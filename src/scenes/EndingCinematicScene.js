import * as THREE from 'three';
import { buildRealisticMonsterRig } from '../entities/VeilleurEntity.js';

/**
 * Live 3D Cinematic Engine for ALL 6 Playable Endings of VEILLE!
 * Every ending dynamically honors the player's "Flouter les scènes graves" (Gore Blur) option:
 *  1. good_knife         : Knife thrust + Guillotine decapitation + Driving surgical knife into monster's eye + Escape!
 *  2. good_poison_balcony: Exhausted poisoned Elena stumbles onto balcony, slips & falls onto iron spikes impaling her eye!
 *  3. neutral_escape     : Bulkhead forced open into freezing night while Elena's shadow lingers behind.
 *  4. bad_poison_forced  : Weakened player knocked out & force-fed their own lethal poison elixir!
 *  5. bad_guillotine     : Overpowered player pinned in guillotine as heavy blade drops across POV!
 *  6. bad_devoured       : Consumed in blood beside Dr. Vasseur's skeleton.
 *  7. bad_burned         : Trapped in blazing hospital oxygen fire as Elena watches through the flames.
 */

export class EndingCinematicScene {
  constructor(textures, audio, input, bloodOverlay, callbacks) {
    this.textures = textures;
    this.audio = audio;
    this.input = input;
    this.bloodOverlay = bloodOverlay;
    this.callbacks = callbacks; // { onGoreActive, onFinished }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030203);
    this.scene.fog = new THREE.FogExp2(0x040202, 0.12);

    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.05, 45);
    this.t = 0;
    this.active = false;
    this.endingKey = 'neutral_escape';
    this.phase = 0;
    this.duration = 7.5;

    this._buildStage();
  }

  _buildStage() {
    const floorMat = this.textures.getMaterial('floorConcrete', 3, 3);
    const wallMat = this.textures.getMaterial('morgueTile', 3, 1);
    const rustMat = this.textures.getMaterial('rustedMetal', 1, 1);
    const steelMat = this.textures.getMaterial('morgueSteel', 1, 1);
    const woodMat = this.textures.getMaterial('darkWood', 1, 1);
    const bloodWetMat = new THREE.MeshStandardMaterial({
      color: 0x5c0303,
      emissive: 0x260101,
      emissiveIntensity: 0.45,
      roughness: 0.1,
    });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), wallMat);
    backWall.position.set(0, 3, -5);
    this.scene.add(backWall);

    this.amb = new THREE.AmbientLight(0x1a1414, 0.25);
    this.scene.add(this.amb);
    this.keyLight = new THREE.PointLight(0xffd2a8, 16, 18, 1.3);
    this.keyLight.position.set(0, 2.8, 1.2);
    this.scene.add(this.keyLight);
    this.redLight = new THREE.PointLight(0xd41410, 8, 15, 1.4);
    this.redLight.position.set(-1.5, 2.2, -1.5);
    this.scene.add(this.redLight);

    // Sculpted realistic monster rig
    this.monster = buildRealisticMonsterRig(this.textures);
    this.scene.add(this.monster.root);

    // Detached close-up sculpted head rig (for the Knife-in-Eye & Balcony Spike-in-Eye closeups!)
    this.closeHeadGroup = new THREE.Group();
    const headRig = buildRealisticMonsterRig(this.textures);
    this.detachedHead = headRig.headMeshGroup;
    this.closeHeadGroup.add(this.detachedHead);
    this.closeHeadGroup.visible = false;
    this.scene.add(this.closeHeadGroup);

    // Realistic Surgical Knife prop (for stabbing eye / monster!)
    this.knifeProp = new THREE.Group();
    const kh = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.03, 0.16), woodMat);
    const kb = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, 0.042, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xe2e6e8, roughness: 0.14, metalness: 0.94 })
    );
    kb.position.z = -0.2;
    const kTipBlood = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.036, 0.13), bloodWetMat);
    kTipBlood.position.z = -0.26;
    this.knifeProp.add(kh, kb, kTipBlood);
    this.knifeProp.visible = false;
    this.scene.add(this.knifeProp);

    // Guillotine Frame + Dropping Blade prop
    this.guillotineGroup = new THREE.Group();
    const gpL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.0, 0.16), rustMat);
    gpL.position.set(-0.55, 1.5, 0);
    const gpR = gpL.clone();
    gpR.position.x = 0.55;
    const gTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.2, 0.2), rustMat);
    gTop.position.set(0, 2.95, 0);
    this.gBlade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.04), steelMat);
    this.gBlade.position.set(0, 2.45, 0);
    this.gBlade.rotation.z = 0.18;
    this.guillotineGroup.add(gpL, gpR, gTop, this.gBlade);
    this.guillotineGroup.visible = false;
    this.scene.add(this.guillotineGroup);

    // Balcony + Jagged Rusted Iron Spikes Pit (for Secret Poison Balcony Ending!)
    this.balconyGroup = new THREE.Group();
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 1.8), rustMat);
    ledge.position.set(0, 3.4, -2.5);
    const bRail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 0.08), rustMat);
    bRail.position.set(0, 3.85, -1.65);
    this.balconyGroup.add(ledge, bRail);
    // Razor-sharp iron spikes pointing straight upward below the balcony!
    this.spikeMat = new THREE.MeshStandardMaterial({ color: 0x4c423b, roughness: 0.45, metalness: 0.82 });
    for (let sx = -1.8; sx <= 1.8; sx += 0.36) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.95, 6), this.spikeMat);
      spike.position.set(sx, 0.48, -1.1 + (Math.abs(sx) % 0.5) * 0.2);
      this.balconyGroup.add(spike);
    }
    // Hero close-up rusted spike piercing the eye!
    this.impaleSpike = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.72, 8), this.spikeMat);
    this.impaleSpike.visible = false;
    this.scene.add(this.impaleSpike);
    this.balconyGroup.visible = false;
    this.scene.add(this.balconyGroup);

    // Poison Flask Prop (for Poison endings!)
    this.poisonFlask = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: 0x38b83c, emissive: 0x268a28, emissiveIntensity: 1.4, transparent: true, opacity: 0.85 })
    );
    this.poisonFlask.visible = false;
    this.scene.add(this.poisonFlask);

    // Roaring Fire particles (for Burned Alive Bad Ending!)
    const fCount = 140;
    const fPos = new Float32Array(fCount * 3);
    for (let i = 0; i < fCount; i++) {
      fPos[i * 3] = (Math.random() - 0.5) * 5;
      fPos[i * 3 + 1] = Math.random() * 2.8;
      fPos[i * 3 + 2] = -0.5 - Math.random() * 4.5;
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    this.firePoints = new THREE.Points(
      fGeo,
      new THREE.PointsMaterial({
        map: this.textures.createGlowSpriteTexture('rgba(255,220,120,1)', 'rgba(255,72,12,0.7)'),
        color: 0xff6218,
        size: 0.45,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.firePoints.visible = false;
    this.scene.add(this.firePoints);

    // Arterial gore droplets spraying during eye stab / guillotine!
    this.eyeBloodDrops = [];
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), bloodWetMat);
      m.visible = false;
      this.scene.add(m);
      this.eyeBloodDrops.push({ mesh: m, vel: new THREE.Vector3() });
    }
  }

  start(endingKey) {
    this.endingKey = endingKey;
    this.t = 0;
    this.phase = 0;
    this.active = true;
    this.duration = endingKey === 'good_knife' || endingKey === 'good_poison_balcony' ? 8.8 : 6.2;

    // Reset all props
    this.monster.root.visible = false;
    this.monster.headMeshGroup.visible = true;
    this.monster.neckGoreCap.visible = false;
    this.monster.root.rotation.set(0, 0, 0);
    this.closeHeadGroup.visible = false;
    this.knifeProp.visible = false;
    this.guillotineGroup.visible = false;
    this.balconyGroup.visible = false;
    this.impaleSpike.visible = false;
    this.poisonFlask.visible = false;
    this.firePoints.visible = false;
    for (const d of this.eyeBloodDrops) d.mesh.visible = false;
    this.bloodOverlay.clear();
    this.callbacks.onGoreActive(false);
    this.audio.setTerrorLevel(0.65);
  }

  _burstDrops(origin) {
    for (const d of this.eyeBloodDrops) {
      d.mesh.visible = true;
      d.mesh.position.copy(origin);
      d.vel.set(
        (Math.random() - 0.5) * 3.5,
        0.8 + Math.random() * 2.8,
        1.2 + Math.random() * 3.6
      );
    }
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    if (!this.active) return { aberration: 0.002, terror: 0, glitch: 0, redPulse: 0 };
    this.t += dt;
    const t = this.t;

    // Update flying blood droplets
    for (const d of this.eyeBloodDrops) {
      if (!d.mesh.visible) continue;
      d.vel.y -= 10.5 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
    }

    let aberration = 0.005;
    let terror = 0.7;
    let glitch = 0.1;
    let redPulse = 0.25;

    // =========================================================================
    // ENDING 1: GOOD ENDING — GUILLOTINE + DRIVING SURGICAL KNIFE INTO EYE!
    // =========================================================================
    if (this.endingKey === 'good_knife') {
      if (t < 3.4) {
        // Shot 1: Monster trapped in Morgue Guillotine -> Blade crashes down severing head!
        this.guillotineGroup.visible = true;
        this.guillotineGroup.position.set(0, 0, -2.4);
        this.monster.root.visible = true;
        this.monster.root.position.set(0, -0.5, -2.4);
        this.monster.torsoPivot.rotation.x = 0.95;

        const dropStart = 1.65;
        if (t < dropStart) {
          this.gBlade.position.y = 2.45;
          this.monster.headPivot.rotation.z = Math.sin(t * 36) * 0.45;
          this.monster.jawGroup.rotation.x = 0.8;
        } else {
          const dropU = Math.min(1, (t - dropStart) / 0.16);
          this.gBlade.position.y = 2.45 - dropU * 1.65;
          if (dropU >= 1 && this.phase < 1) {
            this.phase = 1;
            this.monster.headMeshGroup.visible = false;
            this.monster.neckGoreCap.visible = true;
            this.audio.playGoreExplosion();
            this.input.pulseTerrorBurst(800);
            this._burstDrops(new THREE.Vector3(0, 0.95, -2.3));
            this.bloodOverlay.triggerHeadExplosionSplatter();
            this.callbacks.onGoreActive(true);
          }
        }
        this.camera.position.set(0.35, 1.55, -0.35);
        this.camera.lookAt(0, 1.1, -2.4);
        redPulse = this.phase >= 1 ? 0.85 : 0.35;
      } else {
        // Shot 2 (3.4s - 8.8s): Horrifying visceral close-up driving the surgical knife STRAIGHT INTO THE EYE!
        const u = t - 3.4;
        this.guillotineGroup.visible = false;
        this.monster.root.visible = false;
        this.closeHeadGroup.visible = true;
        this.knifeProp.visible = true;

        this.closeHeadGroup.position.set(0, 1.38, -1.05);
        this.closeHeadGroup.rotation.set(-0.1, 0.08, Math.sin(t * 4) * 0.04);

        const stabProgress = Math.min(1, Math.max(0, (u - 1.1) / 0.35));
        const knifeZ = -0.38 - stabProgress * 0.42; // Plunges deep directly into the right eye cavity (-0.048, +0.16)!
        this.knifeProp.position.set(0.055, 1.53, knifeZ);
        this.knifeProp.rotation.set(0.04, 0.06, 0.1);

        if (stabProgress >= 0.95 && this.phase < 2) {
          this.phase = 2;
          this.audio.playGoreExplosion();
          this.input.pulseTerrorBurst(1100);
          this._burstDrops(new THREE.Vector3(0.05, 1.53, -0.92));
          this.bloodOverlay.triggerHeadExplosionSplatter();
        }

        const shake = this.phase >= 2 ? Math.exp(-(u - 1.45) * 3) * 0.08 : 0.008;
        this.camera.position.set((Math.random() - 0.5) * shake, 1.52 + (Math.random() - 0.5) * shake, -0.18);
        this.camera.lookAt(0.02, 1.5, -1.05);
        this.keyLight.position.set(0.3, 1.9, -0.3);
        this.keyLight.intensity = 14;
        aberration = this.phase >= 2 ? 0.02 : 0.008;
        glitch = this.phase >= 2 ? 0.55 : 0.1;
        redPulse = 0.95;
      }
    }

    // =========================================================================
    // ENDING 2: SECRET GOOD ENDING — POISONED ELENA SLIPS OFF BALCONY ONTO SPIKE THROUGH EYE!
    // =========================================================================
    else if (this.endingKey === 'good_poison_balcony') {
      this.balconyGroup.visible = true;
      if (t < 3.6) {
        // Shot 1: Poisoned exhausted monster staggering on upper balcony, slipping over the edge!
        this.monster.root.visible = true;
        this.poisonFlask.visible = t < 1.3;
        this.poisonFlask.position.set(0.25, 4.1, -2.1);

        if (t < 2.2) {
          // Staggers forward drowsily ignoring every sound
          this.monster.root.position.set(Math.sin(t * 2.5) * 0.25, 3.52, -2.5 + t * 0.42);
          this.monster.torsoPivot.rotation.z = Math.sin(t * 3.2) * 0.22;
        } else {
          // Slips and plummets downward toward the razor iron spikes!
          const fallT = t - 2.2;
          const y = Math.max(0.45, 3.52 - 0.5 * 8.5 * fallT * fallT);
          this.monster.root.position.set(0.1, y, -1.45 + fallT * 0.35);
          this.monster.root.rotation.x = fallT * 1.9;
        }
        this.camera.position.set(1.6, 2.35, 1.4);
        this.camera.lookAt(0, Math.max(0.8, this.monster.root.position.y + 0.6), -1.6);
      } else {
        // Shot 2: Impact onto jagged rusted iron spike piercing straight through her eye!
        const u = t - 3.6;
        if (this.phase < 1) {
          this.phase = 1;
          this.audio.playGoreExplosion();
          this.audio.playJumpscare();
          this.input.pulseTerrorBurst(1000);
          this.bloodOverlay.triggerHeadExplosionSplatter();
          this._burstDrops(new THREE.Vector3(0.04, 1.45, -1.0));
          this.callbacks.onGoreActive(true);
        }
        this.monster.root.visible = false;
        this.closeHeadGroup.visible = true;
        this.impaleSpike.visible = true;

        this.closeHeadGroup.position.set(0, 1.32, -1.05);
        this.closeHeadGroup.rotation.set(0.28, -0.1, 0.22);
        // Rusted iron spike protruding brutally up and straight out through the eye socket!
        this.impaleSpike.position.set(0.055, 1.48, -0.98);
        this.impaleSpike.rotation.set(0.45, 0, -0.12);

        this.camera.position.set(0.15, 1.56, -0.2);
        this.camera.lookAt(0.03, 1.44, -1.05);
        redPulse = 0.92;
        aberration = 0.018;
        glitch = Math.max(0, 0.7 - u * 0.25);
      }
    }

    // =========================================================================
    // ENDING 4: BAD ENDING — KNOCKED OUT & FORCE-FED YOUR OWN POISON!
    // =========================================================================
    else if (this.endingKey === 'bad_poison_forced') {
      this.monster.root.visible = true;
      this.poisonFlask.visible = true;
      this.monster.root.position.set(0, 0.25, -0.95);
      this.monster.torsoPivot.rotation.x = 0.65;
      this.monster.headPivot.rotation.z = Math.sin(t * 16) * 0.28;

      const pour = Math.min(1, Math.max(0, (t - 1.2) / 1.8));
      this.poisonFlask.position.set(0.02, 0.95 - pour * 0.35, -0.38);
      this.poisonFlask.rotation.x = 0.6 + pour * 1.4;

      if (pour > 0.7 && this.phase < 1) {
        this.phase = 1;
        this.audio.playBreathGasp();
        this.input.pulseHeartbeat(0.95);
        this.callbacks.onGoreActive(true);
      }

      // First-person lying paralyzed on floor looking straight up at monster & flask
      this.camera.position.set(0, 0.28, 0.12);
      this.camera.lookAt(0, 1.35, -0.88);
      this.redLight.color.setHex(0x2ea63a);
      this.redLight.intensity = 14;
      aberration = 0.014 + pour * 0.02;
      terror = 0.95;
    }

    // =========================================================================
    // ENDING 5: BAD ENDING — GUILLOTINED BY THE MONSTER!
    // =========================================================================
    else if (this.endingKey === 'bad_guillotine') {
      this.guillotineGroup.visible = true;
      this.guillotineGroup.position.set(0, 0, -0.5);
      this.monster.root.visible = true;
      this.monster.root.position.set(0.95, 0, -1.2);
      this.monster.root.rotation.y = -0.65;

      const dropT = 2.4;
      if (t < dropT) {
        this.gBlade.position.y = 2.5;
        this.camera.position.set(0, 0.72, -0.2);
        this.camera.lookAt(0.2, 1.35, -1.2);
      } else {
        const dU = Math.min(1, (t - dropT) / 0.14);
        this.gBlade.position.y = 2.5 - dU * 1.95;
        if (dU >= 1 && this.phase < 1) {
          this.phase = 1;
          this.audio.playGoreExplosion();
          this.input.pulseTerrorBurst(1100);
          this.bloodOverlay.triggerHeadExplosionSplatter();
          this.callbacks.onGoreActive(true);
        }
        // Severed POV tumbles sideways onto bloody floor!
        const roll = Math.min(1, (t - dropT - 0.1) / 0.7);
        this.camera.position.set(roll * 0.35, 0.72 - roll * 0.58, -0.2 + roll * 0.3);
        this.camera.rotation.set(0, roll * 0.6, roll * 1.48);
        redPulse = 1.0;
        aberration = 0.025;
      }
    }

    // =========================================================================
    // ENDING 6B: BAD ENDING — BURNED ALIVE IN HOSPITAL FLAMES!
    // =========================================================================
    else if (this.endingKey === 'bad_burned') {
      this.firePoints.visible = true;
      this.monster.root.visible = true;
      this.monster.root.position.set(0, 0, -3.2);
      this.monster.headPivot.rotation.z = 0.25;

      const fp = this.firePoints.geometry.getAttribute('position');
      for (let i = 0; i < fp.count; i++) {
        let y = fp.getY(i) + dt * (1.8 + (i % 5) * 0.45);
        if (y > 3.1) y = 0.05;
        fp.setY(i, y);
      }
      fp.needsUpdate = true;

      this.keyLight.color.setHex(0xff5212);
      this.keyLight.intensity = 24 + Math.sin(t * 36) * 8;
      this.redLight.color.setHex(0xff2808);
      this.redLight.intensity = 20;

      if (this.phase < 1) {
        this.phase = 1;
        this.audio.playJumpscare();
        this.input.pulseTerrorBurst(1200);
      }
      this.camera.position.set(Math.sin(t * 14) * 0.05, 1.35 - Math.min(0.6, t * 0.12), 0.4);
      this.camera.lookAt(0, 1.5, -3.2);
      redPulse = 0.9;
      aberration = 0.015;
    }

    // =========================================================================
    // ENDING 6A (DEVOURED) & ENDING 3 (NEUTRAL ESCAPE)
    // =========================================================================
    else if (this.endingKey === 'bad_devoured') {
      this.monster.root.visible = true;
      this.monster.root.position.set(0, -0.35, -0.82);
      this.monster.jawGroup.rotation.x = 0.85;
      this.monster.headPivot.rotation.z = (Math.random() - 0.5) * 0.8;
      if (this.phase < 1) {
        this.phase = 1;
        this.audio.playJumpscare();
        this.audio.playGoreExplosion();
        this.input.pulseTerrorBurst(1200);
        this.bloodOverlay.triggerHeadExplosionSplatter();
        this.callbacks.onGoreActive(true);
      }
      this.camera.position.set((Math.random() - 0.5) * 0.09, 1.7 + (Math.random() - 0.5) * 0.09, 0.15);
      this.camera.lookAt(0, 1.65, -0.82);
      redPulse = 1.0;
      glitch = 0.9;
      aberration = 0.025;
    } else {
      // neutral_escape: Cold dark blue moonlight escape looking back at Elena in the doorway
      this.scene.background.setHex(0x060a10);
      this.scene.fog.color.setHex(0x070c14);
      this.keyLight.color.setHex(0x88a8cc);
      this.keyLight.intensity = 10;
      this.redLight.intensity = 2;
      this.monster.root.visible = true;
      this.monster.root.position.set(0, 0, -4.6);
      this.camera.position.set(0, 1.5, -0.2 + t * 0.35);
      this.camera.lookAt(0, 1.65, -4.6);
      terror = 0.35;
      redPulse = 0;
    }

    if (t >= this.duration) {
      this.active = false;
      this.bloodOverlay.startFadeOut();
      this.callbacks.onGoreActive(false);
      this.callbacks.onFinished(this.endingKey);
    }

    return { aberration, terror, glitch, redPulse };
  }
}
