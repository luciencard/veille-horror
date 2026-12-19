import * as THREE from 'three';
import { PavillonWorld, cellToWorld } from '../world/PavillonWorld.js';
import { VeilleurEntity } from '../entities/VeilleurEntity.js';
import { FirstPersonHands } from '../player/FirstPersonHands.js';

/**
 * Full First-Person Psychological Survival Horror Gameplay Controller.
 * Orchestrates:
 * - Analog PS5 DualSense movement, crouching, sprinting, corner leaning (L1/R1),
 *   focus zoom (R2), quick 180° turn (D-Pad Down), holding breath (L2), flashlight (△/□)
 * - Tactile interaction raycasting (doors, hiding lockers, notes, keys, fuses, breaker, bulkhead)
 * - Escalating P.T./Outlast-style psychological dread events (shattering bulb, moving wheelchair,
 *   morgue drawer sliding open, music box, behind-the-ear whispers, emergency power surge)
 * - Synchronized heartbeat audio + DualSense haptics + visceral jumpscare sequence
 */

const MUSIC_BOX_MELODY = [659.25, 622.25, 659.25, 493.88, 587.33, 523.25, 440.0, 0, 329.63, 440.0, 493.88, 0];

export class GameplayScene {
  constructor(textures, audio, input, callbacks) {
    this.textures = textures;
    this.audio = audio;
    this.input = input;
    this.callbacks = callbacks; // { onHudUpdate, onOpenNote, onOpenJournal, onDeath, onEscape, onSave, t }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020203);
    this.scene.fog = new THREE.FogExp2(0x020203, 0.145);

    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.08, 45);
    this.scene.add(this.camera);

    this.world = new PavillonWorld(this.scene, textures);
    this.entity = new VeilleurEntity(this.scene, this.world, textures, audio, input);
    this.hands = new FirstPersonHands(this.camera, textures, false);

    this._buildFlashlight();

    // Player physical, gameplay & survival RPG stats (VIE, FORCE/PUISSANCE, ESPRIT/BRAIN)
    this.player = {
      pos: cellToWorld(2, 8.7),
      yaw: 0,
      pitch: 0,
      eyeHeight: 1.62,
      crouching: false,
      sprinting: false,
      stamina: 1.0,
      breath: 1.0,
      holdingBreath: false,
      breathExhausted: false,
      hiding: false,
      currentLocker: null,
      leanAmount: 0,
      quickTurnRemaining: 0,
      hasFlashlight: false,
      flashlightOn: false,
      battery: 1.0,
      // Survival stats shaping the 6 Endings!
      life: 100,
      power: 55,
      brain: 100,
      invulnTimer: 0,
      hasKnife: false,
      hasReagentA: false,
      hasReagentB: false,
      hasPoison: false,
      inspectedSkeleton: false,
      keys: new Set(),
      fusesCarried: 0,
      fusesInstalled: 0,
      collectedIds: new Set(),
      notesFound: new Set(),
    };

    // Director & Psychological Horror state
    this.time = 0;
    this.elapsedPlayTime = 0;
    this.stepTimer = 0;
    this.bobPhase = 0;
    this.heartbeatTimer = 0.8;
    this.dripTimer = 3.5;
    this.ambientScareTimer = 16;
    this.musicBoxStep = 0;
    this.musicBoxTimer = 0.7;
    this.musicBoxActive = true;
    this.wheelchairMoved = false;
    this.event1Done = false;
    this.event2Done = false;
    this.event3Done = false;
    this.exitHoldProgress = 0;
    this.terrorSmooth = 0;
    this.glitchBurst = 0;
    this.redPulse = 0;

    // Jumpscare sequence state
    this.jumpscareTimer = 0;
    this.inJumpscare = false;

    // Flashlight wrist inertia
    this.flashYaw = 0;
    this.flashPitch = 0;

    // Active subtitle
    this.subtitleText = '';
    this.subtitleTimer = 0;

    // Raycaster for crisp interaction detection
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 2.65;
    this.activeTarget = null;
  }

  _buildFlashlight() {
    // Primary focused incandescent flashlight beam attached with wrist inertia
    this.flashRig = new THREE.Group();
    this.scene.add(this.flashRig);

    this.flashSpot = new THREE.SpotLight(0xffe9c8, 0, 26, Math.PI * 0.23, 0.58, 1.35);
    this.flashSpot.castShadow = true;
    this.flashSpot.shadow.mapSize.set(1024, 1024);
    this.flashSpot.shadow.camera.near = 0.25;
    this.flashSpot.shadow.camera.far = 24;
    this.flashSpot.shadow.bias = -0.0005;
    this.flashSpot.position.set(0.14, -0.12, -0.05);
    this.flashTarget = new THREE.Object3D();
    this.flashTarget.position.set(0.1, -0.14, -10);
    this.flashRig.add(this.flashSpot);
    this.flashRig.add(this.flashTarget);
    this.flashSpot.target = this.flashTarget;

    // Wide soft bounce spill light so peripheral corridor walls catch eerie dim bounce light
    this.flashSpill = new THREE.PointLight(0xd9c2a0, 0, 7.2, 1.6);
    this.flashSpill.position.set(0.08, -0.08, -0.35);
    this.flashRig.add(this.flashSpill);
  }

  resetNewGame() {
    const start = cellToWorld(2, 8.75);
    this.player.pos.copy(start);
    this.player.yaw = 0; // Facing North toward Guard Desk & glowing flashlight
    this.player.pitch = -0.12;
    this.player.crouching = false;
    this.player.hiding = false;
    this.player.currentLocker = null;
    this.player.stamina = 1;
    this.player.breath = 1;
    this.player.holdingBreath = false;
    this.player.breathExhausted = false;
    this.player.hasFlashlight = false;
    this.player.flashlightOn = false;
    this.player.battery = 1;
    this.player.life = 100;
    this.player.power = 55;
    this.player.brain = 100;
    this.player.invulnTimer = 0;
    this.player.hasKnife = false;
    this.player.hasReagentA = false;
    this.player.hasReagentB = false;
    this.player.hasPoison = false;
    this.player.inspectedSkeleton = false;
    this.hands.setFlashlightHeld(false);
    this.hands.setKnifeHeld(false);
    this.hands.setReadingPaper(false);
    this.player.keys.clear();
    this.player.fusesCarried = 0;
    this.player.fusesInstalled = 0;
    this.player.collectedIds.clear();
    this.player.notesFound.clear();

    this.flashYaw = this.player.yaw;
    this.flashPitch = this.player.pitch;
    this.inJumpscare = false;
    this.jumpscareTimer = 0;
    this.elapsedPlayTime = 0;
    this.event1Done = false;
    this.event2Done = false;
    this.event3Done = false;
    this.wheelchairMoved = false;
    this.musicBoxActive = true;
    this.exitHoldProgress = 0;
    this.terrorSmooth = 0;
    this.glitchBurst = 0;

    // Reset world objects
    if (this.world.deskFlashlightObj) this.world.deskFlashlightObj.visible = true;
    if (this.world.deskFlashlightGlow) this.world.deskFlashlightGlow.intensity = 1.4;
    this.world.emergencyMode = false;
    this.world.powerRestored = false;
    this.world.updateFuseIndicators(0);
    this.world.morgueDrawerTriggered = false;
    this.world.morgueDrawerOpen = 0;
    if (this.world.morgueDrawer04) {
      this.world.morgueDrawer04.position.x = this.world.morgueDrawerBaseX;
    }
    if (this.world.isoBulb) {
      this.world.isoBulb.shattered = false;
      this.world.isoBulb.halo.visible = true;
      this.world.isoBulb.bulbMat.color.setHex(0xffa652);
    }
    if (this.world.wheelchair) {
      this.world.wheelchair.position.set(7.48 * 2.6, 0, 5.7 * 2.6);
      this.world.wheelchair.rotation.y = Math.PI * 0.88;
    }
    for (const d of this.world.doors) {
      d.open = false;
      d.angle = 0;
      d.targetAngle = 0;
      d.locked = Boolean(d.keyId);
    }
    for (const item of this.world.interactables) {
      if (item.collected !== undefined) {
        item.collected = false;
        if (item.object3D) item.object3D.visible = true;
      }
    }

    this.entity.reset(true);
    this.showSubtitle(this.callbacks.t().subtitles.wakeUp, 5.5);
  }

  exportSaveState() {
    return {
      pos: [this.player.pos.x, this.player.pos.z],
      yaw: this.player.yaw,
      hasFlashlight: this.player.hasFlashlight,
      battery: this.player.battery,
      life: this.player.life,
      power: this.player.power,
      brain: this.player.brain,
      hasKnife: this.player.hasKnife,
      hasReagentA: this.player.hasReagentA,
      hasReagentB: this.player.hasReagentB,
      hasPoison: this.player.hasPoison,
      inspectedSkeleton: this.player.inspectedSkeleton,
      keys: [...this.player.keys],
      fusesCarried: this.player.fusesCarried,
      fusesInstalled: this.player.fusesInstalled,
      collectedIds: [...this.player.collectedIds],
      notesFound: [...this.player.notesFound],
      unlockedDoors: this.world.doors.filter((d) => !d.locked).map((d) => d.id),
      event1Done: this.event1Done,
      event2Done: this.event2Done,
      event3Done: this.event3Done,
      elapsedPlayTime: this.elapsedPlayTime,
    };
  }

  restoreSaveState(save) {
    this.resetNewGame();
    if (!save) return;

    this.player.pos.set(save.pos[0], 0, save.pos[1]);
    this.player.yaw = save.yaw || 0;
    this.flashYaw = this.player.yaw;
    this.player.hasFlashlight = Boolean(save.hasFlashlight);
    this.player.flashlightOn = Boolean(save.hasFlashlight);
    this.player.battery = save.battery ?? 1;
    this.player.life = save.life ?? 100;
    this.player.power = save.power ?? 55;
    this.player.brain = save.brain ?? 100;
    this.player.hasKnife = Boolean(save.hasKnife);
    this.player.hasReagentA = Boolean(save.hasReagentA);
    this.player.hasReagentB = Boolean(save.hasReagentB);
    this.player.hasPoison = Boolean(save.hasPoison);
    this.player.inspectedSkeleton = Boolean(save.inspectedSkeleton);
    this.hands.setFlashlightHeld(this.player.hasFlashlight, this.player.flashlightOn);
    this.hands.setKnifeHeld(this.player.hasKnife);
    this.player.keys = new Set(save.keys || []);
    this.player.fusesCarried = save.fusesCarried || 0;
    this.player.fusesInstalled = save.fusesInstalled || 0;
    this.player.collectedIds = new Set(save.collectedIds || []);
    this.player.notesFound = new Set(save.notesFound || []);
    this.event1Done = Boolean(save.event1Done);
    this.event2Done = Boolean(save.event2Done);
    this.event3Done = Boolean(save.event3Done);
    this.elapsedPlayTime = save.elapsedPlayTime || 0;

    if (this.player.hasFlashlight) {
      if (this.world.deskFlashlightObj) this.world.deskFlashlightObj.visible = false;
      if (this.world.deskFlashlightGlow) this.world.deskFlashlightGlow.intensity = 0;
    }

    for (const item of this.world.interactables) {
      if (this.player.collectedIds.has(item.id)) {
        item.collected = true;
        if (item.object3D) item.object3D.visible = false;
      }
    }

    const unlocked = new Set(save.unlockedDoors || []);
    for (const d of this.world.doors) {
      if (unlocked.has(d.id)) d.locked = false;
    }

    if (this.event1Done) {
      this.world.shatterIsoBulb();
      this.musicBoxActive = false;
    }
    this.world.emergencyMode = this.player.fusesInstalled >= 2;
    this.world.updateFuseIndicators(this.player.fusesInstalled);

    // Respawn monster safely away from player's checkpoint!
    if (this.event1Done || this.player.fusesInstalled > 0) {
      const farSpawn = this.player.pos.z > 16 ? cellToWorld(7, 2) : cellToWorld(7, 9);
      const aggro = Math.min(0.95, 0.35 + this.player.fusesInstalled * 0.25 + (this.event2Done ? 0.2 : 0));
      this.entity.activatePatrol(farSpawn, aggro);
    }
  }

  showSubtitle(text, duration = 4.2) {
    this.subtitleText = text;
    this.subtitleTimer = duration;
  }

  resize(width, height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    this.time += dt;

    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.subtitleText = '';
    }
    this.glitchBurst = Math.max(0, this.glitchBurst - dt * 1.4);

    // Handle active jumpscare sequence!
    if (this.inJumpscare) {
      return this._updateJumpscare(dt);
    }

    this.elapsedPlayTime += dt;

    // 1. Player controls & movement
    this._updatePlayerControls(dt);

    // 2. Flashlight beam, wrist inertia, & dynamo
    this._updateFlashlight(dt);

    // 3. Psychological Horror Director (events, wheelchair, music box, whispers)
    this._updateHorrorDirector(dt);

    // 4. Update World doors, lights, drawers
    this.world.update(dt, this.time, this.entity.pos, this.entity.active);

    // 5. Update Le Veilleur Entity AI & Survival Stats (Brain drain under terror, Survivable slash vs Lethal Bad Ending!)
    this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    const entStatus = this.entity.update(dt, this.time, this.player);
    this.terrorSmooth += (entStatus.terror - this.terrorSmooth) * Math.min(1, dt * 3.5);
    this.audio.setTerrorLevel(this.terrorSmooth);

    // Organic ESPRIT (Brain) drain when staring into terror or pitch blackness
    if (this.terrorSmooth > 0.48) {
      this.player.brain = Math.max(0, this.player.brain - dt * (1.8 + this.terrorSmooth * 3.2));
    } else if (this.player.hiding && this.player.holdingBreath) {
      this.player.brain = Math.min(100, this.player.brain + dt * 0.8);
    }

    if (entStatus.caught && this.player.invulnTimer <= 0) {
      if (this.player.life > 46 && !this.player.hiding) {
        // Survivable brutal bloody slash! Knock monster back briefly so you can run/heal!
        this.player.life = Math.max(15, this.player.life - 45);
        this.player.brain = Math.max(0, this.player.brain - 14);
        this.player.power = Math.max(20, this.player.power - 8);
        this.player.invulnTimer = 3.2;
        this.glitchBurst = 1.0;
        this.redPulse = 1.0;
        this.audio.playJumpscare();
        this.input.pulseTerrorBurst(650);
        if (this.player.hasKnife) this.hands.playKnifeSlash();
        this.entity.state = 'PATROL';
        this.entity.waitTimer = 2.6;
        this.entity.path = [];
        this.showSubtitle(
          this.callbacks.t().langName === 'FRANÇAIS'
            ? 'Touché ! Ta blessure saigne — trouve une trousse de soins ou fuis !'
            : 'Slashed! You are bleeding — find a medkit or run!',
          3.8
        );
      } else {
        this._startJumpscare();
      }
    }

    // Animate 3D articulated First-Person Hands!
    const inputMag = Math.hypot(this.input.moveX, this.input.moveY);
    this.hands.setFlashlightHeld(this.player.hasFlashlight, this.player.flashlightOn && this.player.battery > 0.01);
    this.hands.setKnifeHeld(this.player.hasKnife);
    this.hands.update(dt, this.time, {
      moving: inputMag > 0.05 && !this.player.hiding,
      sprinting: this.player.sprinting,
      hiding: this.player.hiding,
      lookDeltaX: this.input.lookX,
      lookDeltaY: this.input.lookY,
      terror: this.terrorSmooth,
    });

    // 6. Synchronized Heartbeat Audio + PS5 DualSense Haptics
    this._updateHeartbeat(dt);

    // 7. Interaction Raycast & Contextual PS5 Prompts
    this._updateInteractions(dt);

    // 8. Update 3D spatial audio listener position
    this.audio.updateListener(this.camera);

    // Push minimal diegetic HUD state to main UI controller
    this.callbacks.onHudUpdate({
      hiding: this.player.hiding,
      holdingBreath: this.player.holdingBreath,
      breath: this.player.breath,
      hasFlashlight: this.player.hasFlashlight,
      battery: this.player.battery,
      flashlightOn: this.player.flashlightOn,
      target: this.activeTarget,
      exitHoldProgress: this.exitHoldProgress,
      subtitle: this.subtitleText,
      objectiveBanner: '',
      terror: this.terrorSmooth,
      showVitals: true,
      vitals: { life: this.player.life, power: this.player.power, brain: this.player.brain },
    });

    return {
      aberration: 0.002 + this.terrorSmooth * 0.009 + this.glitchBurst * 0.012,
      terror: this.terrorSmooth,
      glitch: this.glitchBurst + (this.terrorSmooth > 0.72 ? (this.terrorSmooth - 0.72) * 1.4 : 0),
      redPulse: this.redPulse,
    };
  }

  _updatePlayerControls(dt) {
    const p = this.player;
    const inp = this.input;

    // Toggle Journal with Touchpad
    if (inp.justPressed('touchpad')) {
      this.audio.playPaperRustle();
      this.callbacks.onOpenJournal(this.getJournalData());
      return;
    }

    // Flashlight toggle [△]
    if (inp.justPressed('triangle') && p.hasFlashlight) {
      p.flashlightOn = !p.flashlightOn;
      this.hands.playFlashlightSwitch();
      this.audio.playFlashlightClick();
      inp.pulseClick(0.28);
    }

    // Quiet Dynamo Flashlight Recharge [□]
    if (inp.justPressed('square') && p.hasFlashlight && p.battery < 0.99) {
      p.battery = Math.min(1.0, p.battery + 0.24);
      this.hands.playDynamoShake();
      this.audio.playDynamoCrank();
      inp.pulseClick(0.18);
    }

    // Quick 180° turn [D-Pad Down] (only when not hiding)
    if (inp.justPressed('dpadDown') && !p.hiding && p.quickTurnRemaining <= 0) {
      p.quickTurnRemaining = Math.PI;
    }
    if (p.quickTurnRemaining > 0) {
      const turnStep = Math.min(p.quickTurnRemaining, dt * 13.5);
      p.yaw += turnStep;
      p.quickTurnRemaining -= turnStep;
    }

    // Hold Breath [L2] — crucial while hiding in lockers or sneaking right past Le Veilleur!
    if (inp.isHeld('l2') && !p.breathExhausted) {
      p.holdingBreath = true;
      p.breath = Math.max(0, p.breath - dt * 0.165); // ~6 seconds of held breath
      if (p.breath <= 0.01) {
        p.holdingBreath = false;
        p.breathExhausted = true;
        this.audio.playBreathGasp();
        inp.pulseThud(0.5);
        this.showSubtitle(this.callbacks.t().subtitles.gasp, 2.8);
        // Loud desperate gasp alerts the monster if close!
        if (this.entity.pos.distanceTo(p.pos) < 12) {
          this.entity.alertToPosition(p.pos, true);
        }
      }
    } else {
      p.holdingBreath = false;
      p.breath = Math.min(1, p.breath + dt * 0.26);
      if (p.breath > 0.35) p.breathExhausted = false;
    }

    // Camera Look (Right Stick + Mouse)
    p.yaw -= inp.lookX;
    p.pitch = Math.max(-1.28, Math.min(1.22, p.pitch - inp.lookY));

    // If hiding inside a locker: restrict look cone through wooden slats & allow [✕] exit
    if (p.hiding && p.currentLocker) {
      const baseYaw = p.currentLocker.lookYaw;
      let rel = p.yaw - baseYaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      rel = Math.max(-0.55, Math.min(0.55, rel));
      p.yaw = baseYaw + rel;
      p.pitch = Math.max(-0.32, Math.min(0.32, p.pitch));

      this.camera.position.lerp(p.currentLocker.insidePos, Math.min(1, dt * 10));
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = p.yaw;
      this.camera.rotation.x = p.pitch;
      this.camera.rotation.z = Math.sin(this.time * 1.9) * 0.008 * (1 + this.terrorSmooth * 3);

      // Exit locker with [✕] or [◯]
      if (inp.justPressed('cross') || inp.justPressed('circle')) {
        p.hiding = false;
        p.pos.copy(p.currentLocker.exitPos);
        p.currentLocker = null;
        this.audio.playLockerSound(false);
        inp.pulseClick(0.35);
      }
      return;
    }

    // Crouch toggle [◯]
    if (inp.justPressed('circle')) {
      p.crouching = !p.crouching;
      inp.pulseClick(0.15);
    }

    // Corner Lean [L1 / R1]
    const targetLean = (inp.isHeld('r1') ? 1 : 0) - (inp.isHeld('l1') ? 1 : 0);
    p.leanAmount += (targetLean - p.leanAmount) * Math.min(1, dt * 9.5);

    // Focus Zoom [R2]
    const targetFov = inp.isHeld('r2') ? 52 : 70;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
    this.camera.updateProjectionMatrix();

    // Analog movement with stamina-limited Sprint [L3]
    const inputMag = Math.min(1, Math.hypot(inp.moveX, inp.moveY));
    const wantsSprint = inp.isHeld('l3') && !p.crouching && inputMag > 0.65 && inp.moveY < -0.2;
    if (wantsSprint && p.stamina > 0.06) {
      p.sprinting = true;
      p.stamina = Math.max(0, p.stamina - dt * 0.24);
    } else {
      p.sprinting = false;
      p.stamina = Math.min(1, p.stamina + dt * 0.16);
    }

    const baseSpeed = p.crouching ? 1.55 : p.sprinting ? 4.95 : 2.75;
    const speed = baseSpeed * inputMag;

    if (inputMag > 0.01) {
      const fwdX = -Math.sin(p.yaw);
      const fwdZ = -Math.cos(p.yaw);
      const rightX = Math.cos(p.yaw);
      const rightZ = -Math.sin(p.yaw);

      // moveY is negative when pushing Up/W
      const moveForward = -inp.moveY;
      const moveRight = inp.moveX;
      const len = Math.max(1, Math.hypot(moveForward, moveRight));

      p.pos.x += ((fwdX * moveForward + rightX * moveRight) / len) * speed * dt;
      p.pos.z += ((fwdZ * moveForward + rightZ * moveRight) / len) * speed * dt;

      this.world.resolveCircleCollision(p.pos, 0.34);

      // Realistic head-bob & footstep audio
      const bobRate = p.sprinting ? 11.8 : p.crouching ? 5.2 : 7.6;
      this.bobPhase += dt * bobRate;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = p.sprinting ? 0.32 : p.crouching ? 0.64 : 0.48;
        this.audio.playFootstep(p.sprinting, p.crouching);
        if (p.sprinting && this.entity.active && this.entity.pos.distanceTo(p.pos) < 16) {
          this.entity.alertToPosition(p.pos, false);
        }
      }
    } else {
      this.bobPhase += dt * 1.1;
    }

    // Eye height smooth crouch + head-bob + lateral corner lean
    const targetEye = p.crouching ? 1.04 : 1.62;
    p.eyeHeight += (targetEye - p.eyeHeight) * Math.min(1, dt * 9);

    const bobAmp = inputMag > 0.05 ? (p.sprinting ? 0.055 : p.crouching ? 0.02 : 0.032) : 0.008;
    const bobY = Math.sin(this.bobPhase) * bobAmp;
    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp * 0.55;

    const rightVecX = Math.cos(p.yaw);
    const rightVecZ = -Math.sin(p.yaw);
    const camPos = new THREE.Vector3(
      p.pos.x + rightVecX * (p.leanAmount * 0.36 + bobX),
      p.eyeHeight + bobY,
      p.pos.z + rightVecZ * (p.leanAmount * 0.36 + bobX)
    );
    // Prevent leaning camera through solid walls
    this.world.resolveCircleCollision(camPos, 0.22);

    // Subtle terror micro-tremor in camera
    const tremor = this.terrorSmooth > 0.35 ? (this.terrorSmooth - 0.35) * 0.012 : 0;
    const tx = (Math.random() - 0.5) * tremor;
    const ty = (Math.random() - 0.5) * tremor;

    this.camera.position.copy(camPos);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = p.yaw + tx;
    this.camera.rotation.x = p.pitch + ty;
    this.camera.rotation.z = -p.leanAmount * 0.14;
  }

  _updateFlashlight(dt) {
    const p = this.player;

    // Smooth wrist inertia lag so the beam trails organically behind head turn
    const lag = Math.min(1, dt * 12.5);
    let dyaw = p.yaw - this.flashYaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    this.flashYaw += dyaw * lag;
    this.flashPitch += (p.pitch - this.flashPitch) * lag;

    this.flashRig.position.copy(this.camera.position);
    this.flashRig.rotation.order = 'YXZ';
    this.flashRig.rotation.y = this.flashYaw;
    this.flashRig.rotation.x = this.flashPitch;

    if (!p.hasFlashlight || !p.flashlightOn || p.battery <= 0.005) {
      this.flashSpot.intensity = 0;
      this.flashSpill.intensity = 0;
      return;
    }

    // Gentle battery drain (~210 seconds per full charge, always quietly rechargeable via [□])
    p.battery = Math.max(0, p.battery - dt * 0.0046);

    let power = 1.0;
    if (p.battery < 0.26) {
      const low = p.battery / 0.26;
      power *= 0.4 + 0.6 * low;
      if (Math.random() < (1 - low) * 0.16) power *= 0.18;
    }

    // Entity proximity causes spooky electrical flashlight sputter!
    if (this.entity.active) {
      const d = this.entity.pos.distanceTo(p.pos);
      if (d < 9.5 && Math.random() < (1 - d / 9.5) * 0.35) {
        power *= 0.12 + Math.random() * 0.5;
      }
    }

    this.flashSpot.intensity = 38.0 * power;
    this.flashSpill.intensity = 5.4 * power;
  }

  _updateHorrorDirector(dt) {
    const p = this.player;
    const t = this.callbacks.t();

    // Subtle echoing subterranean water drips
    this.dripTimer -= dt;
    if (this.dripTimer <= 0) {
      this.dripTimer = 3.2 + Math.random() * 5.2;
      const pt = this.world.dripPoints[Math.floor(Math.random() * this.world.dripPoints.length)];
      if (pt.distanceTo(p.pos) < 22) {
        this.audio.playWaterDrip(pt);
      }
    }

    // Haunting detuned music box in Isolation Cell 03 before Fuse 1 is taken
    if (this.musicBoxActive) {
      const dMusic = this.world.musicBoxPos.distanceTo(p.pos);
      if (dMusic < 15.5) {
        this.musicBoxTimer -= dt;
        if (this.musicBoxTimer <= 0) {
          this.musicBoxTimer = 0.62 + (this.musicBoxStep % 4 === 3 ? 0.35 : 0);
          const freq = MUSIC_BOX_MELODY[this.musicBoxStep % MUSIC_BOX_MELODY.length];
          this.musicBoxStep++;
          if (freq > 0) {
            this.audio.playMusicBoxNote(this.world.musicBoxPos, freq);
          }
        }
      }
    }

    // P.T.-style creepy Wheelchair relocation behind player's back once Fuse 1 is grabbed
    if (this.event1Done && !this.wheelchairMoved && this.world.wheelchair) {
      const dCorridor = Math.abs(p.pos.x - 7.5 * 2.6);
      // Relocate when player is far away in Isolation / Service
      if (dCorridor > 6.5) {
        this.wheelchairMoved = true;
        this.world.wheelchair.position.set(7.45 * 2.6, 0, 8.2 * 2.6);
        this.world.wheelchair.rotation.y = Math.PI * 0.12;
      }
    }

    // Infirmary Event #2: Entering Infirmary strobes the fluorescent & shows corridor silhouette
    if (!this.event2Done && p.pos.x > 10 * 2.6 && p.pos.z > 6 * 2.6 && p.pos.z < 9 * 2.6) {
      this.event2Done = true;
      if (this.world.infirmaryLight) {
        this.world.infirmaryLight.strobeTimer = 4.2;
      }
      this.audio.playBulbBuzzSpike();
      this.audio.playDistantSlam(cellToWorld(7, 7));
      this.input.pulseThud(0.55);
      // Ensure Le Veilleur is actively patrolling if player came to Infirmary before Isolation!
      if (!this.entity.active) {
        this.entity.activatePatrol(cellToWorld(7, 3), 0.45);
      } else {
        this.entity.aggression = Math.max(this.entity.aggression, 0.55);
      }
    }

    // Morgue Event #3: Stainless steel Body Drawer 04 slides open by itself + whisper behind ear!
    if (!this.event3Done && p.pos.x > 11.4 * 2.6 && p.pos.z < 4.6 * 2.6) {
      this.event3Done = true;
      this.world.morgueDrawerTriggered = true;
      this.audio.playDoorCreak(cellToWorld(13, 2.7), true);
      setTimeout(() => {
        if (!this.inJumpscare) {
          this.audio.playWhisperBehindEar(this.camera, Math.random() > 0.5 ? 1 : -1);
          this.input.pulseClick(0.32);
        }
      }, 1500);
    }

    // Organic unscripted psychological dread (behind-the-ear whispers, distant door bangs)
    this.ambientScareTimer -= dt;
    if (this.ambientScareTimer <= 0 && !p.hiding) {
      this.ambientScareTimer = 22 + Math.random() * 24;
      const roll = Math.random();
      if (roll < 0.45) {
        this.audio.playWhisperBehindEar(this.camera, Math.random() > 0.5 ? 1 : -1);
        this.glitchBurst = 0.25;
      } else {
        const randDoor = this.world.doors[Math.floor(Math.random() * this.world.doors.length)];
        if (randDoor && randDoor.pos.distanceTo(p.pos) > 5) {
          this.audio.playDistantSlam(randDoor.pos);
          randDoor.rattleTimer = 0.9;
        }
      }
    }
  }

  _updateHeartbeat(dt) {
    this.redPulse = Math.max(0, this.redPulse - dt * 1.8);
    if (this.terrorSmooth < 0.14) return;

    const bpm = 64 + this.terrorSmooth * 102;
    const interval = 60 / bpm;
    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = interval;
      this.audio.playHeartbeat(this.terrorSmooth);
      this.input.pulseHeartbeat(this.terrorSmooth * 0.78);
      this.redPulse = Math.min(1, 0.2 + this.terrorSmooth * 0.85);
    }
  }

  _updateInteractions(dt) {
    const p = this.player;
    const t = this.callbacks.t();

    if (p.hiding) {
      this.activeTarget = {
        icon: 'cross',
        text: t.prompts.exitLocker,
        isHold: false,
      };
      this.exitHoldProgress = 0;
      return;
    }

    // Raycast from screen center
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const meshes = [];
    const meshMap = new Map();
    for (const it of this.world.interactables) {
      if (it.collected) continue;
      if (it.mesh) {
        meshes.push(it.mesh);
        meshMap.set(it.mesh, it);
      }
    }

    let chosen = null;
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      chosen = meshMap.get(hits[0].object);
    } else {
      // Gentle proximity+aim cone fallback for small items (keys, fuses, paper notes) on PS5 analog sticks!
      const camDir = new THREE.Vector3();
      this.camera.getWorldDirection(camDir);
      let bestScore = 0.82;
      for (const it of this.world.interactables) {
        if (it.collected) continue;
        const dist = it.pos.distanceTo(this.camera.position);
        if (dist > 2.85) continue;
        const toIt = it.pos.clone().sub(this.camera.position).normalize();
        const dot = toIt.dot(camDir);
        if (dot > bestScore) {
          bestScore = dot;
          chosen = it;
        }
      }
    }

    if (!chosen) {
      this.activeTarget = null;
      this.exitHoldProgress = 0;
      return;
    }

    // Determine prompt label
    let promptText = '';
    let isHold = false;
    switch (chosen.type) {
      case 'flashlight':
        promptText = t.prompts.pickupFlashlight;
        break;
      case 'door': {
        const d = chosen.door;
        if (d.locked) {
          promptText = p.keys.has(d.keyId) ? t.prompts.unlockWithKey : t.prompts.lockedDoor;
        } else {
          promptText = d.open ? t.prompts.closeDoor : t.prompts.openDoor;
        }
        break;
      }
      case 'locker':
        promptText = t.prompts.hideLocker;
        break;
      case 'note':
        promptText = t.prompts.readNote;
        break;
      case 'fuse':
        promptText = t.prompts.takeFuse;
        break;
      case 'key':
        promptText = t.prompts[chosen.promptKey] || 'Prendre la clé';
        break;
      case 'fuse_box':
        if (p.fusesInstalled >= 3) promptText = t.prompts.fuseBoxFull;
        else if (p.fusesCarried > 0) promptText = `${t.prompts.insertFuse} (${p.fusesInstalled}/3)`;
        else promptText = `${t.prompts.fuseBoxNeed} (${p.fusesInstalled}/3)`;
        break;
      case 'exit_door':
        if (this.world.powerRestored) {
          promptText = t.prompts.exitDoorHold;
          isHold = true;
        } else {
          promptText = t.prompts.exitDoorNoPower;
        }
        break;
      case 'skeleton':
        promptText = t.prompts.inspectSkeleton;
        break;
      case 'knife':
        promptText = t.prompts.takeKnife;
        break;
      case 'medkit':
        promptText = t.prompts.takeMedkit;
        break;
      case 'stimulant':
        promptText = t.prompts.takeStimulant;
        break;
      case 'reagent_a':
        promptText = t.prompts.takeReagentA;
        break;
      case 'reagent_b':
        promptText = t.prompts.takeReagentB;
        break;
      case 'poison_station':
        if (p.hasPoison) promptText = t.langName === 'FRANÇAIS' ? 'Jus poison mortel prêt — Déposer sur le balcon Nord' : 'Lethal poison brewed — Place on North Balcony';
        else if (p.hasReagentA && p.hasReagentB) promptText = t.prompts.craftPoison;
        else promptText = t.langName === 'FRANÇAIS' ? 'Paillasse chimique — 2 réactifs requis pour le poison' : 'Chem Bench — 2 Poison Reagents needed';
        break;
      case 'guillotine':
        if (p.hasKnife) promptText = t.prompts.armGuillotine;
        else promptText = t.langName === 'FRANÇAIS' ? 'Guillotine de la Morgue — Couteau chirurgical requis' : 'Morgue Guillotine — Surgical Knife required';
        break;
      case 'balcony_trap':
        if (p.hasPoison) promptText = t.prompts.placePoisonTrap;
        else promptText = t.langName === 'FRANÇAIS' ? 'Balcon Nord (pics en contrebas) — Jus poison optionnel' : 'North Balcony (spiked drop) — Optional poison trap';
        break;
    }

    this.activeTarget = {
      icon: 'cross',
      text: promptText,
      isHold,
    };

    // Handle Exit Bulkhead Hold [✕] for 2.4 tense seconds!
    if (chosen.type === 'exit_door' && this.world.powerRestored) {
      if (this.input.isHeld('cross')) {
        this.exitHoldProgress = Math.min(1, this.exitHoldProgress + dt / 2.35);
        if (Math.random() < 0.2) this.input.pulseClick(0.25);
        if (this.exitHoldProgress >= 1) {
          this.audio.playDoorCreak(chosen.pos, true);
          this.input.pulseThud(0.9);
          this.callbacks.onTriggerEnding('neutral_escape', this._collectEndingStats());
        }
      } else {
        this.exitHoldProgress = Math.max(0, this.exitHoldProgress - dt * 0.9);
      }
      return;
    }
    this.exitHoldProgress = 0;

    // Single-press interaction [✕]
    if (this.input.justPressed('cross')) {
      this._executeInteraction(chosen);
    }
  }

  _executeInteraction(chosen) {
    const p = this.player;
    const t = this.callbacks.t();

    switch (chosen.type) {
      case 'flashlight':
        this.hands.playReachGrab();
        chosen.collected = true;
        chosen.object3D.visible = false;
        if (this.world.deskFlashlightGlow) this.world.deskFlashlightGlow.intensity = 0;
        p.hasFlashlight = true;
        p.flashlightOn = true;
        p.collectedIds.add(chosen.id);
        this.audio.playFlashlightClick();
        this.input.pulseClick(0.35);
        this.showSubtitle(t.subtitles.gotFlashlight, 5.2);
        this.callbacks.onSave(this.exportSaveState());
        break;

      case 'door': {
        this.hands.playReachGrab();
        const d = chosen.door;
        if (d.locked) {
          if (p.keys.has(d.keyId)) {
            d.locked = false;
            d.open = true;
            this.audio.playUnlock();
            this.audio.playDoorCreak(d.pos, true);
            this.input.pulseClick(0.45);
            this.showSubtitle(t.subtitles.unlocked, 3.2);
            this.callbacks.onSave(this.exportSaveState());
          } else {
            this.audio.playDoorLocked();
            d.rattleTimer = 0.25;
            this.input.pulseClick(0.35);
            const msg = d.keyId === 'key_infirmary' ? t.subtitles.needKeyInfirmary : t.subtitles.needKeyMorgue;
            this.showSubtitle(msg, 4.0);
          }
        } else {
          d.open = !d.open;
          this.audio.playDoorCreak(d.pos, d.open);
          this.input.pulseClick(0.22);
        }
        break;
      }

      case 'locker':
        p.hiding = true;
        p.currentLocker = chosen.locker;
        p.yaw = chosen.locker.lookYaw;
        p.pitch = 0;
        p.crouching = false;
        this.audio.playLockerSound(true);
        this.input.pulseClick(0.32);
        this.showSubtitle(t.subtitles.hideTip, 3.8);
        break;

      case 'note':
        this.hands.playReachGrab();
        this.hands.setReadingPaper(true);
        if (!p.notesFound.has(chosen.noteKey)) {
          p.brain = Math.min(100, p.brain + 12);
        }
        p.notesFound.add(chosen.noteKey);
        this.audio.playPaperRustle();
        this.input.pulseClick(0.18);
        this.callbacks.onOpenNote(chosen.noteKey);
        break;

      case 'key':
        this.hands.playReachGrab();
        chosen.collected = true;
        chosen.object3D.visible = false;
        p.keys.add(chosen.keyId);
        p.collectedIds.add(chosen.id);
        this.audio.playPickup();
        this.input.pulseClick(0.35);
        this.callbacks.onSave(this.exportSaveState());
        break;

      case 'fuse':
        this.hands.playReachGrab();
        chosen.collected = true;
        chosen.object3D.visible = false;
        p.fusesCarried += 1;
        p.collectedIds.add(chosen.id);
        this.audio.playPickup();
        this.input.pulseClick(0.4);
        this._onFuseCollected(chosen.id);
        this.callbacks.onSave(this.exportSaveState());
        break;

      case 'skeleton':
        this.hands.playReachGrab();
        p.inspectedSkeleton = true;
        p.brain = Math.min(100, p.brain + 10);
        this.audio.playWhisperBehindEar(this.camera, 1);
        this.input.pulseThud(0.45);
        this.showSubtitle(
          t.langName === 'FRANÇAIS'
            ? 'Le Dr. Vasseur... dévoré jusqu\'à l\'os. Son badge mentionne le couteau à l\'Infirmerie, la guillotine de la Morgue, et un poison mortel pour le balcon Nord.'
            : 'Dr. Vasseur... devoured to the bone. His badge hints at the Infirmary knife, the Morgue guillotine, and a lethal poison for the North balcony.',
          6.8
        );
        break;

      case 'knife':
        this.hands.playReachGrab();
        chosen.collected = true;
        chosen.object3D.visible = false;
        p.hasKnife = true;
        p.power = Math.min(100, p.power + 22);
        p.collectedIds.add(chosen.id);
        this.hands.setKnifeHeld(true);
        this.audio.playPickup();
        this.input.pulseClick(0.42);
        this.showSubtitle(
          t.langName === 'FRANÇAIS'
            ? 'Couteau chirurgical récupéré (+FORCE). Utilise-le avec la guillotine de la Morgue si tu es assez fort.'
            : 'Surgical knife acquired (+POWER). Use it with the Morgue guillotine if strong enough.',
          4.8
        );
        this.callbacks.onSave(this.exportSaveState());
        break;

      case 'medkit':
        this.hands.playReachGrab();
        chosen.collected = true;
        chosen.object3D.visible = false;
        p.life = Math.min(100, p.life + 45);
        p.collectedIds.add(chosen.id);
        this.audio.playPickup();
        this.input.pulseClick(0.3);
        this.showSubtitle(t.langName === 'FRANÇAIS' ? 'Blessures pansées (+45 VIE).' : 'Wounds treated (+45 LIFE).', 3.0);
        this.callbacks.onSave(this.exportSaveState());
        break;

      case 'stimulant':
        this.hands.playSyringeDraw();
        chosen.collected = true;
        chosen.object3D.visible = false;
        p.power = Math.min(100, p.power + 28);
        p.collectedIds.add(chosen.id);
        this.audio.playPickup();
        this.input.pulseHeartbeat(0.75);
        this.showSubtitle(t.langName === 'FRANÇAIS' ? 'Adrénaline injectée (+28 FORCE) !' : 'Adrenaline injected (+28 POWER)!', 3.2);
        this.callbacks.onSave(this.exportSaveState());
        break;

      case 'reagent_a':
        this.hands.playReachGrab();
        chosen.collected = true;
        chosen.object3D.visible = false;
        p.hasReagentA = true;
        p.collectedIds.add(chosen.id);
        this.audio.playPickup();
        this.showSubtitle(t.langName === 'FRANÇAIS' ? 'Acide phénolique récupéré (1/2). Cherche le concentré à la Morgue.' : 'Phenolic acid found (1/2). Find the concentrate in the Morgue.', 4.0);
        this.callbacks.onSave(this.exportSaveState());
        break;

      case 'reagent_b':
        this.hands.playReachGrab();
        chosen.collected = true;
        chosen.object3D.visible = false;
        p.hasReagentB = true;
        p.collectedIds.add(chosen.id);
        this.audio.playPickup();
        this.showSubtitle(t.langName === 'FRANÇAIS' ? 'Concentré Nécrolyse récupéré (2/2). Prépare le poison à l\'Infirmerie !' : 'Necrolysis concentrate found (2/2). Brew the poison in the Infirmary!', 4.2);
        this.callbacks.onSave(this.exportSaveState());
        break;

      case 'poison_station':
        if (p.hasReagentA && p.hasReagentB && !p.hasPoison) {
          this.hands.playReachGrab();
          p.hasPoison = true;
          p.brain = Math.min(100, p.brain + 10);
          this.audio.playFuseSlot(false);
          this.input.pulseThud(0.45);
          this.showSubtitle(
            t.langName === 'FRANÇAIS'
              ? 'Jus poison ultra-mortel préparé ! Dépose-le sur le balcon Nord (attention : garde assez de VIE et d\'ESPRIT !).'
              : 'Lethal poison elixir brewed! Place it on the North balcony (keep your LIFE & BRAIN high!).',
            5.5
          );
          this.callbacks.onSave(this.exportSaveState());
        } else {
          this.audio.playDoorLocked();
        }
        break;

      case 'guillotine':
        if (p.hasKnife) {
          this.hands.playKnifeSlash();
          if (p.power >= 65 && p.brain >= 45) {
            this.callbacks.onTriggerEnding('good_knife', this._collectEndingStats());
          } else {
            this.callbacks.onTriggerEnding('bad_guillotine', this._collectEndingStats());
          }
        } else {
          this.audio.playDoorLocked();
        }
        break;

      case 'balcony_trap':
        if (p.hasPoison) {
          this.hands.playReachGrab();
          if (p.life >= 45 && p.brain >= 50 && p.power >= 45) {
            this.callbacks.onTriggerEnding('good_poison_balcony', this._collectEndingStats());
          } else {
            this.callbacks.onTriggerEnding('bad_poison_forced', this._collectEndingStats());
          }
        } else {
          this.audio.playDoorLocked();
        }
        break;

      case 'fuse_box':
        if (p.fusesCarried > 0 && p.fusesInstalled < 3) {
          p.fusesCarried -= 1;
          p.fusesInstalled += 1;
          const isFinal = p.fusesInstalled >= 3;
          this.world.updateFuseIndicators(p.fusesInstalled);
          this.audio.playFuseSlot(isFinal);
          this.input.pulseThud(isFinal ? 0.95 : 0.6);

          if (p.fusesInstalled === 1) {
            this.showSubtitle(t.subtitles.insertedFuse1, 4.0);
            if (!this.entity.active) this.entity.activatePatrol(cellToWorld(7, 3), 0.45);
          } else if (p.fusesInstalled === 2) {
            this.world.emergencyMode = true;
            this.showSubtitle(t.subtitles.insertedFuse2, 4.8);
            this.entity.activatePatrol(cellToWorld(7, 3), 0.72);
            this.entity.alertToPosition(cellToWorld(7, 7), true);
          } else if (isFinal) {
            this.world.emergencyMode = true;
            this.showSubtitle(t.subtitles.insertedFuse3, 6.0);
            // Spawn Le Veilleur up the North corridor rushing down toward the alarm klaxon!
            this.entity.activatePatrol(cellToWorld(7, 3), 1.0);
            this.entity.alertToPosition(this.world.breakerPos, true);
          }
          this.callbacks.onSave(this.exportSaveState());
        } else {
          this.audio.playDoorLocked();
        }
        break;

      case 'exit_door':
        if (!this.world.powerRestored) {
          this.audio.playDoorLocked();
          this.input.pulseClick(0.35);
        }
        break;
    }
  }

  _onFuseCollected(fuseId) {
    const t = this.callbacks.t();
    if (fuseId === 'fuse_1' && !this.event1Done) {
      // HORROR EVENT #1 (P.T. Style): Bulb shatters, music box cuts dead, door slams & rattles, first apparition!
      this.event1Done = true;
      this.musicBoxActive = false;
      this.world.shatterIsoBulb();
      this.audio.playBulbShatter(this.world.isoBulb.pos);
      this.input.pulseThud(0.85);
      this.glitchBurst = 0.65;
      this.showSubtitle(t.subtitles.gotFuse1, 5.0);

      const cellDoor = this.world.doors.find((d) => d.id === 'door_iso_cell3');
      if (cellDoor) {
        cellDoor.open = false;
        cellDoor.rattleTimer = 1.65;
        this.audio.playDistantSlam(cellDoor.pos);
      }

      // Trigger chilling hallway glimpse right outside Cell 03!
      setTimeout(() => {
        if (!this.inJumpscare) {
          this.entity.triggerHallwayGlimpse(cellToWorld(4.5, 4), this.player.pos, 4.5);
        }
      }, 1200);
    } else if (fuseId === 'fuse_2') {
      this.showSubtitle(t.subtitles.gotFuse2, 4.8);
      if (!this.entity.active) {
        this.entity.activatePatrol(cellToWorld(7, 4), 0.62);
      } else {
        this.entity.aggression = Math.max(this.entity.aggression, 0.68);
        this.entity.alertToPosition(cellToWorld(8, 7), false);
      }
    } else if (fuseId === 'fuse_3') {
      this.showSubtitle(t.subtitles.gotFuse3, 5.2);
      this.entity.activatePatrol(cellToWorld(7, 4), 0.85);
    }
  }

  _startJumpscare() {
    this.inJumpscare = true;
    this.jumpscareTimer = 1.25;
    this.player.hiding = false;
    this.audio.playJumpscare();
    this.input.pulseTerrorBurst(1150);

    // Position Le Veilleur's screaming twitching face directly inches in front of the camera!
    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    this.entity.pos.copy(this.camera.position).addScaledVector(fwd, 0.72);
    this.entity.pos.y = this.camera.position.y - 2.02;
    this.entity.root.position.copy(this.entity.pos);
    this.entity.yaw = Math.atan2(this.camera.position.x - this.entity.pos.x, this.camera.position.z - this.entity.pos.z);
    this.entity.root.rotation.y = this.entity.yaw;
    this.entity.faceLight.intensity = 4.2;
    this.entity.faceLight.color.setHex(0xd4b08a);
  }

  _updateJumpscare(dt) {
    this.jumpscareTimer -= dt;

    // Violent horror camera shake + strobing dead face light + jaw unhinged scream
    const shake = 0.085;
    this.camera.rotation.z = (Math.random() - 0.5) * 0.28;
    this.camera.rotation.x += (Math.random() - 0.5) * shake;
    this.camera.rotation.y += (Math.random() - 0.5) * shake;

    this.entity.headPivot.rotation.z = (Math.random() - 0.5) * 0.9;
    this.entity.jawGroup.rotation.x = 0.78;
    this.entity.mouthCavity.scale.y = 2.4;
    this.entity.faceLight.intensity = Math.random() > 0.35 ? 6.5 : 0.4;
    this.flashSpot.intensity = Math.random() > 0.4 ? 14 : 0;

    if (this.jumpscareTimer <= 0) {
      this.inJumpscare = false;
      const p = this.player;
      // Dynamically choose a dramatic Bad Ending based on how you played + VIE / FORCE / ESPRIT!
      if (p.hasPoison && (p.life < 50 || p.power < 50 || p.brain < 45)) {
        this.callbacks.onTriggerEnding('bad_poison_forced', this._collectEndingStats());
      } else if (this.world.emergencyMode) {
        this.callbacks.onTriggerEnding('bad_burned', this._collectEndingStats());
      } else if (p.pos.x > 10.5 * 2.6 && p.pos.z < 5.0 * 2.6) {
        this.callbacks.onTriggerEnding('bad_guillotine', this._collectEndingStats());
      } else if (p.brain < 38) {
        this.callbacks.onTriggerEnding('bad_devoured', this._collectEndingStats());
      } else {
        this.callbacks.onDeath();
      }
    }

    return {
      aberration: 0.022,
      terror: 1.0,
      glitch: 1.0,
      redPulse: 1.0,
    };
  }

  _collectEndingStats() {
    return {
      timeSec: Math.round(this.elapsedPlayTime),
      notesFound: this.player.notesFound.size,
      life: Math.round(this.player.life),
      power: Math.round(this.player.power),
      brain: Math.round(this.player.brain),
    };
  }

  getJournalData() {
    const p = this.player;
    const t = this.callbacks.t();
    let objective = t.objectives.flashlight;
    if (p.hasFlashlight) {
      if (this.world.powerRestored) {
        objective = t.objectives.escape;
      } else {
        objective = t.objectives.fuses(p.fusesCarried, p.fusesInstalled);
      }
    }

    const items = [];
    if (p.hasFlashlight) items.push(t.langName === 'FRANÇAIS' ? 'Lampe torche à dynamo' : 'Dynamo Flashlight');
    if (p.hasKnife) items.push(t.langName === 'FRANÇAIS' ? 'Couteau chirurgical (+FORCE)' : 'Surgical Knife (+POWER)');
    if (p.hasPoison) items.push(t.langName === 'FRANÇAIS' ? 'Jus poison mortel (Balcon Nord)' : 'Lethal Poison Elixir (North Balcony)');
    else {
      if (p.hasReagentA) items.push(t.langName === 'FRANÇAIS' ? 'Acide phénolique (Poison 1/2)' : 'Phenolic Acid (Poison 1/2)');
      if (p.hasReagentB) items.push(t.langName === 'FRANÇAIS' ? 'Concentré Nécrolyse (Poison 2/2)' : 'Necrolysis Concentrate (Poison 2/2)');
    }
    if (p.keys.has('key_infirmary')) items.push(t.langName === 'FRANÇAIS' ? 'Clé de l\'Infirmerie' : 'Infirmary Key');
    if (p.keys.has('key_morgue')) items.push(t.langName === 'FRANÇAIS' ? 'Clé de la Morgue' : 'Morgue Key');
    items.push(
      t.langName === 'FRANÇAIS'
        ? `ÉTAT — VIE ${Math.round(p.life)}% • FORCE ${Math.round(p.power)}% • ESPRIT ${Math.round(p.brain)}%`
        : `STATUS — LIFE ${Math.round(p.life)}% • POWER ${Math.round(p.power)}% • BRAIN ${Math.round(p.brain)}%`
    );
    if (p.fusesCarried > 0) {
      items.push(
        t.langName === 'FRANÇAIS'
          ? `Fusible haute tension ×${p.fusesCarried}`
          : `High-Voltage Fuse ×${p.fusesCarried}`
      );
    }

    return {
      objective,
      items,
      notes: [...p.notesFound].map((k) => t.notes[k]).filter(Boolean),
    };
  }
}
