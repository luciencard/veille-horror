import * as THREE from 'three';
import { buildRealisticMonsterRig } from '../entities/VeilleurEntity.js';

/**
 * Cinematic 20.5-Second Real-Time 3D Opening Intro & Horror Trailer!
 * Timeline (synchronized to public/audio/trailer_score.wav):
 *  0.00s - 3.50s : "PXR GAME PRESENTS" distressed horror title over swirling blood-tinted smoke
 *  3.50s - 6.20s : Trailer Shot 1 — Blood-soaked corridor dolly, red strobe bulb, moving shadow
 *  6.20s - 9.00s : Trailer Shot 2 — Blinking bulb hallway: Le Veilleur teleports closer every flash!
 *  9.00s - 11.60s: Trailer Shot 3 — Terrifying close-up stalking silhouette + claws scraping past
 *  11.60s - 13.50s: Dead stillness -> dying beam -> camera whips around...
 *  13.50s - 15.80s: SCREAMING MONSTER JUMPSCARE inches from lens (max strobe + DualSense vibration!)
 *  15.80s - 20.30s: VISCERAL 3D HEAD EXPLOSION (flying bone/flesh/blood chunks + neck fountain)
 *                   + realistic thick flowing blood cascading down the camera lens -> Main Menu!
 */

export class TrailerIntroScene {
  constructor(textures, audio, input, bloodOverlay, uiCallbacks) {
    this.textures = textures;
    this.audio = audio;
    this.input = input;
    this.bloodOverlay = bloodOverlay;
    this.ui = uiCallbacks; // { onTitleCard, onComplete }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020102);
    this.scene.fog = new THREE.FogExp2(0x030101, 0.16);

    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.06, 40);

    this.t = 0;
    this.active = false;
    this.audioStarted = false;
    this.jumpscareTriggered = false;
    this.exploded = false;
    this.fadeTriggered = false;
    this.lastCardId = '';

    // 3D gore debris particles for the head explosion
    this.goreChunks = [];
    this.neckSprayParticles = [];

    this._buildStage();
    this._buildGorePool();
  }

  _buildStage() {
    const panelMat = this.textures.getMaterial('panelWall', 6, 1);
    const floorMat = this.textures.getMaterial('floorConcrete', 2, 8);
    const ceilMat = this.textures.getMaterial('ceilingDirty', 2, 8);
    const trimMat = this.textures.getMaterial('darkWood', 2, 1);

    // Narrow terrifying blood-soaked psychiatric corridor stage
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 26), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -10);
    this.scene.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 26), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, 3.1, -10);
    this.scene.add(ceil);

    const wallL = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.1), panelMat);
    wallL.rotation.y = Math.PI / 2;
    wallL.position.set(-1.65, 1.55, -10);
    const wallR = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.1), panelMat);
    wallR.rotation.y = -Math.PI / 2;
    wallR.position.set(1.65, 1.55, -10);
    this.scene.add(wallL, wallR);

    for (let z = -1; z >= -20; z -= 2.4) {
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.1, 0.2), trimMat);
      pL.position.set(-1.58, 1.55, z);
      const pR = pL.clone();
      pR.position.x = 1.58;
      this.scene.add(pL, pR);
    }

    // Wet realistic arterial blood pools, drag trails, and wall splatters along the trailer corridor
    const drag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 5.2), this.textures.createBloodDragTrailMaterial(1));
    drag.rotation.x = -Math.PI / 2;
    drag.position.set(0.05, 0.01, -5.8);
    this.scene.add(drag);

    for (let i = 0; i < 3; i++) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), this.textures.createBloodPoolMaterial(i + 2));
      pool.rotation.x = -Math.PI / 2;
      pool.position.set((i - 1) * 0.35, 0.012, -3.5 - i * 4.2);
      this.scene.add(pool);
    }

    const spL = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), this.textures.createBloodSplatterWallMaterial(2));
    spL.rotation.y = Math.PI / 2;
    spL.position.set(-1.62, 1.5, -5.5);
    const spR = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), this.textures.createBloodSplatterWallMaterial(5));
    spR.rotation.y = -Math.PI / 2;
    spR.position.set(1.62, 1.55, -8.8);
    const handL = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), this.textures.createBloodHandprintMaterial(1));
    handL.rotation.y = Math.PI / 2;
    handL.position.set(-1.62, 1.45, -3.4);
    this.scene.add(spL, spR, handL);

    // Lighting rig for dramatic horror cuts
    this.ambLight = new THREE.AmbientLight(0x160808, 0.22);
    this.scene.add(this.ambLight);

    this.corridorRedLight = new THREE.PointLight(0xcc1610, 0, 14, 1.5);
    this.corridorRedLight.position.set(0, 2.6, -6.5);
    this.scene.add(this.corridorRedLight);

    this.corridorWarmLight = new THREE.PointLight(0xffa44a, 0, 14, 1.5);
    this.corridorWarmLight.position.set(0, 2.55, -10.5);
    this.scene.add(this.corridorWarmLight);

    // Harsh camera flashlight / strobe light for jumpscare & head explosion
    this.scareLight = new THREE.PointLight(0xffe6cc, 0, 10, 1.2);
    this.scene.add(this.scareLight);

    // Ultra-realistic sculpted monster rig
    this.monster = buildRealisticMonsterRig(this.textures);
    this.scene.add(this.monster.root);

    // Atmospheric swirling dark crimson embers during PXR GAME PRESENTS
    const count = 180;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 3.4;
      pos[i * 3 + 1] = 0.2 + Math.random() * 2.8;
      pos[i * 3 + 2] = -0.6 - Math.random() * 14;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.embers = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: this.textures.createDustParticleTexture(),
        color: 0xd96638,
        size: 0.045,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.scene.add(this.embers);
  }

  _buildGorePool() {
    // 95 high-velocity 3D gore chunks, wet arterial droplets, skull fragments & dark tissue
    const bloodMat = new THREE.MeshStandardMaterial({
      color: 0x5c0303,
      emissive: 0x260101,
      emissiveIntensity: 0.45,
      roughness: 0.1,
      metalness: 0.08,
    });
    const fleshMat = new THREE.MeshStandardMaterial({
      color: 0x3b0808,
      roughness: 0.24,
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xb8a88c,
      roughness: 0.55,
    });

    const chunkGeo = new THREE.DodecahedronGeometry(0.032, 0);
    const dropGeo = new THREE.SphereGeometry(0.022, 6, 6);
    const shardGeo = new THREE.TetrahedronGeometry(0.028, 0);

    for (let i = 0; i < 95; i++) {
      const kind = i % 7 === 0 ? 'bone' : i % 3 === 0 ? 'flesh' : 'blood';
      const geo = kind === 'bone' ? shardGeo : kind === 'flesh' ? chunkGeo : dropGeo;
      const mat = kind === 'bone' ? boneMat : kind === 'flesh' ? fleshMat : bloodMat;
      const mesh = new THREE.Mesh(geo, mat);
      const scale = kind === 'blood' ? 0.5 + Math.random() * 1.6 : 0.65 + Math.random() * 1.35;
      mesh.scale.set(scale, scale * (0.6 + Math.random() * 0.9), scale);
      mesh.visible = false;
      this.scene.add(mesh);
      this.goreChunks.push({
        mesh,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
      });
    }

    // Arterial fountain jets shooting upward from ruptured neck after head explosion
    for (let i = 0; i < 45; i++) {
      const m = new THREE.Mesh(dropGeo, bloodMat);
      m.visible = false;
      this.scene.add(m);
      this.neckSprayParticles.push({
        mesh: m,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5 + Math.random() * 0.6,
      });
    }
  }

  start() {
    this.t = 0;
    this.active = true;
    this.audioStarted = false;
    this.jumpscareTriggered = false;
    this.exploded = false;
    this.fadeTriggered = false;
    this.lastCardId = '';

    this.monster.root.visible = false;
    this.monster.headMeshGroup.visible = true;
    this.monster.neckGoreCap.visible = false;
    this.monster.root.rotation.set(0, 0, 0);
    this.monster.torsoPivot.rotation.set(0.22, 0, 0);
    this.monster.jawGroup.rotation.x = 0;

    for (const c of this.goreChunks) c.mesh.visible = false;
    for (const p of this.neckSprayParticles) p.mesh.visible = false;
    this.bloodOverlay.clear();

    this.audio.setMode('trailer');
    this._tryStartAudio();
  }

  _tryStartAudio() {
    if (!this.audioStarted && this.audio.initialized) {
      if (this.audio.playTrailerScore(this.t)) {
        this.audioStarted = true;
      }
    }
  }

  stop() {
    this.active = false;
    this.audio.stopTrailerScore();
    this.ui.onTitleCard(null);
    if (this.ui.onGoreActive) this.ui.onGoreActive(false);
  }

  _emitCard(id, main, sub = '', style = 'normal') {
    if (this.lastCardId === id) return;
    this.lastCardId = id;
    this.ui.onTitleCard(main ? { main, sub, style } : null);
  }

  _triggerHeadExplosion(origin) {
    this.exploded = true;
    this.monster.headMeshGroup.visible = false;
    this.monster.neckGoreCap.visible = true;
    if (this.ui.onGoreActive) this.ui.onGoreActive(true);

    // If studio trailer WAV didn't start (e.g. unlocked mid-way), fire standalone gore explosion WAV!
    if (!this.audioStarted) {
      this.audio.playGoreExplosion();
    }
    this.input.pulseTerrorBurst(900);

    // Launch all 95 3D gore/bone/blood chunks violently toward camera & walls!
    for (const c of this.goreChunks) {
      c.mesh.visible = true;
      c.mesh.position.copy(origin).add(
        new THREE.Vector3((Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.14)
      );
      const speed = 2.6 + Math.random() * 6.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      // Bias strongly forward (+Z toward camera lens!) so blood & chunks blast straight into the viewer's face!
      c.vel.set(
        Math.cos(theta) * Math.cos(phi) * speed * 0.85,
        Math.sin(phi) * speed * 0.75 + 1.6,
        Math.abs(Math.sin(theta) * Math.cos(phi)) * speed * 1.15 + 1.8
      );
      c.rotVel.set(
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18
      );
    }

    // Trigger massive photorealistic 2D fluid-physics blood splatter + flowing rivulets across entire camera lens!
    this.bloodOverlay.triggerHeadExplosionSplatter();
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    if (!this.active) return { aberration: 0.002, terror: 0, glitch: 0, redPulse: 0 };

    this.t += dt;
    this._tryStartAudio();

    const t = this.t;
    let aberration = 0.0028;
    let terror = 0.15;
    let glitch = 0;
    let redPulse = 0;

    // Gentle upward ember drift
    const ePos = this.embers.geometry.getAttribute('position');
    for (let i = 0; i < ePos.count; i++) {
      let y = ePos.getY(i) + dt * 0.18;
      if (y > 2.95) y = 0.15;
      ePos.setY(i, y);
    }
    ePos.needsUpdate = true;

    // =========================================================================
    // PHASE 1 (0.0s - 3.5s): "PXR GAME PRESENTS" Studio Title Intro
    // =========================================================================
    if (t < 3.5) {
      this.monster.root.visible = false;
      this.corridorRedLight.intensity = 2.8 * Math.min(1, t / 1.5);
      this.corridorWarmLight.intensity = 0;
      this.scareLight.intensity = 0;

      this.camera.fov = 52;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(0, 1.45, -0.5 - t * 0.25);
      this.camera.lookAt(0, 1.4, -12);

      if (t > 0.35 && t < 3.15) {
        this._emitCard('pxr', 'PXR GAME', 'PRESENTS', 'studio');
      } else {
        this._emitCard('none_1', null);
      }
      terror = 0.2;
    }

    // =========================================================================
    // PHASE 2 (3.5s - 6.3s): TRAILER SHOT 1 — Blood Corridor Dolly
    // =========================================================================
    else if (t < 6.3) {
      const u = t - 3.5;
      this.monster.root.visible = true;
      this.monster.root.position.set(0.28, 0, -13.2);
      this.monster.root.rotation.y = 0;
      this.monster.headPivot.rotation.z = Math.sin(t * 24) * 0.28;

      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(Math.sin(t * 1.8) * 0.08, 1.15, -1.6 - u * 1.45);
      this.camera.lookAt(0, 1.25, -14);

      const flicker = Math.sin(t * 36) > -0.35 ? 1.0 : 0.15;
      this.corridorRedLight.position.set(0, 2.55, -5.8);
      this.corridorRedLight.intensity = 14.5 * flicker;
      this.corridorWarmLight.intensity = 4.5 * flicker;
      this.scareLight.position.copy(this.camera.position);
      this.scareLight.intensity = 5.5;

      if (u > 0.5 && u < 2.2) {
        this._emitCard('card_1', 'PAVILLON 04', '1987', 'trailer');
      } else {
        this._emitCard('none_2', null);
      }
      terror = 0.42;
      aberration = 0.0045;
      glitch = flicker < 0.3 ? 0.32 : 0;
    }

    // =========================================================================
    // PHASE 3 (6.3s - 9.2s): TRAILER SHOT 2 — Strobing Bulb Teleport Closer!
    // =========================================================================
    else if (t < 9.2) {
      const u = t - 6.3;
      this.monster.root.visible = true;

      // Monster leaps closer with every dark strobe blink!
      const step = Math.floor(u / 0.72); // 0, 1, 2, 3
      const mz = -11.5 + step * 2.55;
      this.monster.root.position.set(step % 2 === 0 ? -0.18 : 0.14, 0, mz);
      this.monster.root.rotation.y = 0;
      this.monster.armL.rotation.x = -0.35 - step * 0.18;
      this.monster.armR.rotation.x = -0.42 - step * 0.18;
      this.monster.headPivot.rotation.z = (step % 2 === 0 ? 1 : -1) * 0.36;
      this.monster.jawGroup.rotation.x = 0.15 + step * 0.16;

      this.camera.fov = 52 - step * 3;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(0, 1.52, -1.2);
      this.camera.lookAt(this.monster.root.position.x, 1.78, mz);

      const blinkPhase = (u % 0.72) / 0.72;
      const lit = blinkPhase > 0.24 && blinkPhase < 0.85;
      this.corridorWarmLight.position.set(0, 2.45, mz + 1.4);
      this.corridorWarmLight.intensity = lit ? 18.0 : 0.0;
      this.corridorRedLight.intensity = lit ? 5.0 : 0.0;
      this.scareLight.intensity = lit ? 4.5 : 0;
      this.scareLight.position.copy(this.camera.position);

      if (u > 0.2 && u < 1.9) {
        this._emitCard('card_2', 'NE REGARDE PAS', '', 'trailer');
      } else {
        this._emitCard('none_3', null);
      }
      terror = 0.65;
      aberration = 0.0065;
      glitch = !lit ? 0.55 : 0.08;
    }

    // =========================================================================
    // PHASE 4 (9.2s - 11.7s): TRAILER SHOT 3 — Clawing Past Camera in Crimson
    // =========================================================================
    else if (t < 11.7) {
      const u = t - 9.2;
      this.monster.root.visible = true;
      this.monster.root.position.set(-1.3 + u * 1.15, 0, -4.6);
      this.monster.root.rotation.y = Math.PI * 0.42;
      this.monster.headPivot.rotation.y = -0.7; // Turns crooked skull directly to stare at camera!
      this.monster.headPivot.rotation.z = Math.sin(t * 32) * 0.35;
      this.monster.legL.rotation.x = Math.sin(t * 7.5) * 0.45;
      this.monster.legR.rotation.x = -Math.sin(t * 7.5) * 0.35;

      this.camera.fov = 54;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(0.35, 1.48, -2.5);
      this.camera.lookAt(this.monster.root.position.x * 0.5, 1.75, -4.6);

      this.corridorRedLight.position.set(0, 2.3, -3.5);
      this.corridorRedLight.intensity = 16.0 * (0.55 + 0.45 * Math.sin(t * 28));
      this.corridorWarmLight.intensity = 0;
      this.scareLight.intensity = 3.5;
      this.scareLight.position.copy(this.camera.position);

      if (u > 0.35 && u < 2.0) {
        this._emitCard('card_3', 'RETIENS TON SOUFFLE', '', 'trailer');
      } else {
        this._emitCard('none_4', null);
      }
      terror = 0.78;
      aberration = 0.008;
      redPulse = 0.5;
    }

    // =========================================================================
    // PHASE 5 (11.7s - 13.52s): DEAD SILENCE BUILD-UP (False Calm -> Trap!)
    // =========================================================================
    else if (t < 13.52) {
      const u = t - 11.7;
      this._emitCard('none_5', null);
      this.monster.root.visible = false;
      this.corridorRedLight.intensity = 0.3;
      this.corridorWarmLight.intensity = 0;

      // Trembling lone dim light looking down empty blood corridor -> suddenly spins back!
      this.camera.fov = 60;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(0, 1.56, -3.0);
      const whip = u > 1.55 ? ((u - 1.55) / 0.27) * Math.PI : 0;
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(
        Math.sin(t * 5) * 0.015,
        whip + Math.sin(t * 2.2) * 0.04,
        0
      );
      this.scareLight.position.copy(this.camera.position);
      this.scareLight.intensity = u > 1.4 ? 0.3 : 3.2;
      terror = 0.32;
      aberration = 0.003;
    }

    // =========================================================================
    // PHASE 6 (13.52s - 15.80s): FULL SCREAMING MONSTER JUMPSCARE!!
    // =========================================================================
    else if (t < 15.8) {
      const u = t - 13.52;
      this._emitCard('none_6', null);

      if (!this.jumpscareTriggered) {
        this.jumpscareTriggered = true;
        if (!this.audioStarted) this.audio.playJumpscare();
        this.input.pulseTerrorBurst(1600);
      }

      this.monster.root.visible = true;
      // Lunges violently right into the camera lens!
      const lungeZ = -1.35 + Math.min(1, u / 0.22) * 0.64;
      this.monster.root.position.set(0, -0.42, lungeZ);
      this.monster.root.rotation.set(0, 0, 0);
      this.monster.headPivot.rotation.set(
        (Math.random() - 0.5) * 0.28,
        (Math.random() - 0.5) * 0.22,
        (Math.random() - 0.5) * 0.72
      );
      this.monster.jawGroup.rotation.x = 0.78 + Math.sin(t * 48) * 0.12;
      this.monster.mouthCavity.scale.y = 2.45;
      this.monster.armL.rotation.x = -1.55;
      this.monster.armR.rotation.x = -1.62;

      this.camera.fov = 56 + Math.sin(t * 55) * 4;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        (Math.random() - 0.5) * 0.08,
        1.78 + (Math.random() - 0.5) * 0.08,
        0.12
      );
      this.camera.lookAt(0, 1.76, lungeZ);
      this.camera.rotation.z += (Math.random() - 0.5) * 0.24;

      // Brutal horror strobe directly on the blood-soaked screaming face!
      const strobe = Math.sin(t * 62) > -0.15;
      this.scareLight.position.set(0, 1.85, 0.22);
      this.scareLight.color.setHex(strobe ? 0xffdfc4 : 0xcc1210);
      this.scareLight.intensity = strobe ? 18.0 : 9.5;
      this.corridorRedLight.intensity = 12.0;

      terror = 1.0;
      aberration = 0.022;
      glitch = 0.88;
      redPulse = 0.92;
    }

    // =========================================================================
    // PHASE 7 (15.80s - 20.30s): VISCERAL HEAD EXPLOSION + BLOOD POUR -> MENU!
    // =========================================================================
    else {
      const u = t - 15.8;

      if (!this.exploded) {
        const headWorld = new THREE.Vector3(0, 1.8, -0.7);
        this._triggerHeadExplosion(headWorld);
      }

      // Headless body convulses & collapses backward into the dark crimson fog!
      this.monster.root.visible = true;
      const collapse = Math.min(1, u / 1.65);
      this.monster.root.position.set(0, -0.42 - collapse * 0.55, -0.71 - collapse * 0.75);
      this.monster.root.rotation.x = -collapse * 1.15;
      this.monster.armL.rotation.x = -1.2 + collapse * 1.4;
      this.monster.armR.rotation.x = -1.2 + collapse * 1.1;

      // Update 3D physics gore chunks & arterial fountain spray!
      const neckPos = new THREE.Vector3(
        0,
        1.65 - collapse * 0.85,
        -0.71 - collapse * 0.75
      );

      for (const c of this.goreChunks) {
        if (!c.mesh.visible) continue;
        c.vel.y -= 13.5 * dt;
        c.mesh.position.addScaledVector(c.vel, dt);
        c.mesh.rotation.x += c.rotVel.x * dt;
        c.mesh.rotation.y += c.rotVel.y * dt;
        c.mesh.rotation.z += c.rotVel.z * dt;
        if (c.mesh.position.y < 0.03) {
          c.mesh.position.y = 0.03;
          c.vel.multiplyScalar(0.22);
          c.rotVel.multiplyScalar(0.3);
        }
      }

      // Continuous pressurized dark blood jet spraying from ruptured neck for 1.8s
      for (const sp of this.neckSprayParticles) {
        sp.life -= dt;
        if (sp.life <= 0 && u < 1.85) {
          sp.life = sp.maxLife;
          sp.mesh.visible = true;
          sp.mesh.position.copy(neckPos);
          sp.vel.set(
            (Math.random() - 0.5) * 1.9,
            2.4 + Math.random() * 3.4,
            0.6 + Math.random() * 2.5
          );
        }
        if (sp.mesh.visible) {
          sp.vel.y -= 11.5 * dt;
          sp.mesh.position.addScaledVector(sp.vel, dt);
          if (sp.life <= 0 || sp.mesh.position.y < 0.02) sp.mesh.visible = false;
        }
      }

      // Camera reels back briefly then settles in dark crimson haze
      const kick = Math.exp(-u * 4.5);
      this.camera.position.set(
        (Math.random() - 0.5) * 0.14 * kick,
        1.78 + (Math.random() - 0.5) * 0.12 * kick,
        0.12 + Math.min(0.65, u * 0.4)
      );
      this.camera.lookAt(0, 1.55 - collapse * 0.4, -1.2);
      this.camera.rotation.z = (Math.random() - 0.5) * 0.3 * kick;

      // Explosive flash fading rapidly into dark arterial red gloom
      this.scareLight.color.setHex(0xb8100c);
      this.scareLight.intensity = 22.0 * Math.exp(-u * 2.2) + 2.2;
      this.corridorRedLight.intensity = 8.0 * Math.max(0, 1 - u / 3.8);

      terror = Math.max(0.25, 1.0 - u * 0.2);
      aberration = 0.026 * kick + 0.005;
      glitch = kick * 0.95;
      redPulse = Math.max(0.2, 1.0 - u * 0.25);

      // Smoothly transition into the Main Menu while the realistic blood drips down & clears!
      if (u >= 3.2 && !this.fadeTriggered) {
        this.fadeTriggered = true;
        this.bloodOverlay.startFadeOut();
        this.ui.onComplete();
      }
    }

    return { aberration, terror, glitch, redPulse };
  }
}
