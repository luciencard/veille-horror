import * as THREE from 'three';
import { buildRealisticMonsterRig } from '../entities/VeilleurEntity.js';

/**
 * VEILLE v2 Main Menu Scene — NO Lightbulb!
 * Right Foreground Focal Piece:
 *   Scratched stainless-steel hospital surgical tray table under a harsh overhead
 *   surgical spotlight shaft, holding:
 *     - Glowing dark-crimson bio-serum flask (NÉCROLYSE-X9)
 *     - Antique steel & glass hypodermic syringe
 *     - Razor-sharp blood-stained surgical knife / scalpel
 *     - Live glowing vintage ECG heart-rate monitor in shadow behind the tray
 *
 * Progressive Idle Crime-Scene Escalation (if player lingers on Main Menu!):
 *   0s - 14s : Eerie clinical dread, pulsing ECG, slow dust drift
 *  14s - 28s : Phase 1 — Fresh thick blood drops fall from the ceiling onto the steel tray,
 *              expanding into a glistening arterial blood puddle dripping onto the floor!
 *  28s - 45s : Phase 2 — ECG flatlines crimson, flashing crime-scene emergency beacon illuminates
 *              yellow-black crime tape, smeared wall handprints & bloody skeletal crime scene down the hall!
 *  45s+      : Phase 3 — Heavy footsteps approach, lights strobe wildly, and Le Veilleur's
 *              blood-weeping face peers straight out of the shadowed back doorway at you!
 */

export class MainMenuScene {
  constructor(textures, audio) {
    this.textures = textures;
    this.audio = audio;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030203);
    this.scene.fog = new THREE.FogExp2(0x040202, 0.16);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.08, 36);
    this.camera.position.set(0.08, 1.38, 0.45);
    this.camera.lookAt(0.15, 1.12, -3.5);

    this.time = 0;
    this.idleTime = 0;
    this.crimePhase = 0;
    this.dripDropY = 2.6;
    this.dripActive = false;
    this.nextDripTime = 12.5;
    this.trayBloodScale = 0.01;
    this.monsterPeekTimer = 0;
    this.ecgFlatlined = false;
    this.ecgCursorX = 0;

    this._buildRoomAndCorridor();
    this._buildSurgicalCrimeTable();
    this._buildCrimeSceneEvents();
    this._buildDustMotes();
  }

  resetIdle() {
    this.idleTime = 0;
    this.crimePhase = 0;
    this.trayBloodScale = 0.01;
    this.ecgFlatlined = false;
    this.nextDripTime = 12.0;
    if (this.trayBloodPool) this.trayBloodPool.scale.setScalar(0.001);
    if (this.crimeTapeGroup) this.crimeTapeGroup.visible = false;
    if (this.corpseGroup) this.corpseGroup.visible = false;
    if (this.crimeBeacon) this.crimeBeacon.intensity = 0;
    if (this.monster) this.monster.root.visible = false;
  }

  _buildRoomAndCorridor() {
    const panelMat = this.textures.getMaterial('panelWall', 4, 1);
    const tileMat = this.textures.getMaterial('infirmaryTile', 3, 1);
    const floorMat = this.textures.getMaterial('floorConcrete', 3, 6);
    const ceilMat = this.textures.getMaterial('ceilingDirty', 2, 6);
    const trimMat = this.textures.getMaterial('darkWood', 2, 1);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 20), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -7.5);
    this.scene.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 20), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, 3.1, -7.5);
    this.scene.add(ceil);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.1), panelMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-2.1, 1.55, -7.5);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.1), tileMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(2.35, 1.55, -7.5);
    this.scene.add(rightWall);

    // Recessed dark hospital doorway frame mid-corridor (crime scene backdrop)
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.1, 0.25), trimMat);
    frameL.position.set(-1.55, 1.55, -5.8);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.1, 0.25), trimMat);
    frameR.position.set(1.65, 1.55, -5.8);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 0.25), trimMat);
    frameTop.position.set(0.05, 2.74, -5.8);
    this.scene.add(frameL, frameR, frameTop);

    // Hinged background door that slowly creaks open when idle!
    this.bgDoorPivot = new THREE.Group();
    this.bgDoorPivot.position.set(-1.05, 0, -5.8);
    this.scene.add(this.bgDoorPivot);
    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 2.38, 0.08),
      this.textures.getMaterial('woodDoor', 1, 1)
    );
    doorLeaf.position.set(0.71, 1.19, 0);
    this.bgDoorPivot.add(doorLeaf);

    this.scene.add(new THREE.AmbientLight(0x161214, 0.26));
  }

  _buildSurgicalCrimeTable() {
    const steelMat = this.textures.getMaterial('morgueSteel', 1, 1);
    const rustMat = this.textures.getMaterial('rustedMetal', 1, 1);
    const woodMat = this.textures.getMaterial('darkWood', 1, 1);
    const bloodWetMat = new THREE.MeshStandardMaterial({
      color: 0x5c0303,
      emissive: 0x220101,
      emissiveIntensity: 0.4,
      roughness: 0.1,
      metalness: 0.1,
    });

    // Right foreground surgical trolley (exact iconic right-third balance of the menu!)
    this.tableGroup = new THREE.Group();
    this.tableGroup.position.set(0.76, 0, -1.68);
    this.tableGroup.rotation.y = -0.34;
    this.scene.add(this.tableGroup);

    // Stainless tabletop + lower tray + 4 tubular steel legs
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.045, 0.68), steelMat);
    top.position.y = 0.96;
    const rimF = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.06, 0.025), steelMat);
    rimF.position.set(0, 0.99, 0.34);
    const rimB = rimF.clone();
    rimB.position.z = -0.34;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.03, 0.6), rustMat);
    shelf.position.y = 0.36;
    this.tableGroup.add(top, rimF, rimB, shelf);

    [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.96, 8), rustMat);
      leg.position.set(lx, 0.48, lz);
      this.tableGroup.add(leg);
    });

    // 1. Glowing Bio-Serum Vial "NÉCROLYSE-X9" (centerpiece on steel tray!)
    const vialGroup = new THREE.Group();
    vialGroup.position.set(-0.18, 0.99, 0.04);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xd8c8be,
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.34,
    });
    const vialGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 20), glassMat);
    vialGlass.position.y = 0.12;
    const serumLiquidMat = new THREE.MeshStandardMaterial({
      color: 0x8f0b0b,
      emissive: 0xa6120c,
      emissiveIntensity: 1.45,
      roughness: 0.12,
    });
    this.serumLiquidMat = serumLiquidMat;
    const serumLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.17, 18), serumLiquidMat);
    serumLiquid.position.y = 0.095;
    const vialCap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.045, 16), rustMat);
    vialCap.position.y = 0.255;
    vialGroup.add(vialGlass, serumLiquid, vialCap);
    this.tableGroup.add(vialGroup);

    // Soft ominous crimson glow radiating out of the NÉCROLYSE-X9 vial
    this.vialLight = new THREE.PointLight(0xcc2014, 4.2, 4.2, 1.5);
    this.vialLight.position.set(-0.18, 1.15, 0.08);
    this.tableGroup.add(this.vialLight);

    // 2. Antique Glass & Steel Hypodermic Syringe lying beside the vial
    const syr = new THREE.Group();
    syr.position.set(0.14, 1.01, 0.16);
    syr.rotation.y = 0.42;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 12), glassMat);
    barrel.rotation.z = Math.PI / 2;
    const bloodFill = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.14, 10), bloodWetMat);
    bloodFill.rotation.z = Math.PI / 2;
    bloodFill.position.x = -0.02;
    const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 8), steelMat);
    plunger.rotation.z = Math.PI / 2;
    plunger.position.x = 0.15;
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.001, 0.11, 6), steelMat);
    needle.rotation.z = Math.PI / 2;
    needle.position.x = -0.16;
    syr.add(barrel, bloodFill, plunger, needle);
    this.tableGroup.add(syr);

    // 3. Blood-Stained Surgical Knife / Autopsy Blade gleaming on the right edge
    const knife = new THREE.Group();
    knife.position.set(0.16, 1.0, -0.08);
    knife.rotation.y = -0.58;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.032), woodMat);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.005, 0.044),
      new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.18, metalness: 0.92 })
    );
    blade.position.set(-0.18, 0, 0.002);
    const bladeBlood = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.007, 0.032), bloodWetMat);
    bladeBlood.position.set(-0.22, 0.001, 0.006);
    knife.add(handle, blade, bladeBlood);
    this.tableGroup.add(knife);

    // 4. Live Canvas-Animated Vintage ECG Hospital Monitor perched on back-right corner
    const ecgC = document.createElement('canvas');
    ecgC.width = 256;
    ecgC.height = 128;
    this.ecgCanvas = ecgC;
    this.ecgCtx = ecgC.getContext('2d');
    this.ecgCtx.fillStyle = '#06110a';
    this.ecgCtx.fillRect(0, 0, 256, 128);
    this.ecgTex = new THREE.CanvasTexture(ecgC);
    this.ecgTex.colorSpace = THREE.SRGBColorSpace;

    const ecgBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.26), rustMat);
    ecgBox.position.set(0.22, 1.13, -0.2);
    ecgBox.rotation.y = -0.2;
    const ecgScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.35, 0.19),
      new THREE.MeshBasicMaterial({ map: this.ecgTex })
    );
    ecgScreen.position.set(0.19, 1.14, -0.068);
    ecgScreen.rotation.y = -0.2;
    this.tableGroup.add(ecgBox, ecgScreen);

    this.ecgLight = new THREE.PointLight(0x45b864, 1.8, 3.2);
    this.ecgLight.position.set(0.18, 1.15, 0.08);
    this.tableGroup.add(this.ecgLight);

    // 5. Overhead harsh surgical exam spotlight illuminating the surgical tray & knives
    this.examSpot = new THREE.SpotLight(0xffe6cc, 18.5, 11, Math.PI * 0.24, 0.65, 1.4);
    this.examSpot.position.set(0.82, 2.95, -1.45);
    this.examTarget = new THREE.Object3D();
    this.examTarget.position.set(0.74, 0.96, -1.68);
    this.scene.add(this.examSpot, this.examTarget);
    this.examSpot.target = this.examTarget;

    // Expanding arterial blood puddle on the steel tray (grows during Idle Phase 1!)
    this.trayBloodPool = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 0.56),
      this.textures.createBloodPoolMaterial(9)
    );
    this.trayBloodPool.rotation.x = -Math.PI / 2;
    this.trayBloodPool.position.set(0.0, 0.988, 0.05);
    this.trayBloodPool.scale.setScalar(0.001);
    this.tableGroup.add(this.trayBloodPool);

    // Falling thick blood drop from ceiling straight onto the surgical tray!
    this.fallingDrop = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), bloodWetMat);
    this.fallingDrop.scale.set(0.8, 1.6, 0.8);
    this.fallingDrop.visible = false;
    this.scene.add(this.fallingDrop);
  }

  _buildCrimeSceneEvents() {
    // Crime scene yellow-black perimeter tape across the back doorway (appears in Phase 2!)
    const tapeC = document.createElement('canvas');
    tapeC.width = 512;
    tapeC.height = 64;
    const tctx = tapeC.getContext('2d');
    tctx.fillStyle = '#c4961a';
    tctx.fillRect(0, 0, 512, 64);
    tctx.fillStyle = '#12100e';
    for (let x = -64; x < 580; x += 64) {
      tctx.beginPath();
      tctx.moveTo(x, 0);
      tctx.lineTo(x + 28, 0);
      tctx.lineTo(x + 12, 64);
      tctx.lineTo(x - 16, 64);
      tctx.fill();
    }
    tctx.fillStyle = '#110f0c';
    tctx.font = 'bold 26px monospace';
    tctx.fillText('NE PAS FRANCHIR // PAVILLON 04', 28, 42);
    const tapeTex = new THREE.CanvasTexture(tapeC);
    tapeTex.colorSpace = THREE.SRGBColorSpace;
    const tapeMat = new THREE.MeshStandardMaterial({ map: tapeTex, roughness: 0.6, side: THREE.DoubleSide });

    this.crimeTapeGroup = new THREE.Group();
    const t1 = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.14), tapeMat);
    t1.position.set(-0.1, 1.38, -5.62);
    t1.rotation.z = -0.08;
    const t2 = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.14), tapeMat);
    t2.position.set(-0.1, 0.96, -5.6);
    t2.rotation.z = 0.06;
    this.crimeTapeGroup.add(t1, t2);
    this.crimeTapeGroup.visible = false;
    this.scene.add(this.crimeTapeGroup);

    // Crime-scene background blood pool, wall splatter & skeletal outline (appears in Phase 2!)
    this.corpseGroup = new THREE.Group();
    const bgPool = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 2.8),
      this.textures.createBloodPoolMaterial(5)
    );
    bgPool.rotation.x = -Math.PI / 2;
    bgPool.position.set(-0.2, 0.01, -7.2);
    const wallSp = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.3),
      this.textures.createBloodSplatterWallMaterial(4)
    );
    wallSp.rotation.y = Math.PI / 2;
    wallSp.position.set(-2.06, 1.48, -4.6);
    const wallHand = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 0.75),
      this.textures.createBloodHandprintMaterial(3)
    );
    wallHand.rotation.y = Math.PI / 2;
    wallHand.position.set(-2.05, 1.35, -3.1);
    this.corpseGroup.add(bgPool, wallSp, wallHand);
    this.corpseGroup.visible = false;
    this.scene.add(this.corpseGroup);

    // Rotating crimson emergency crime-scene beacon behind the back doorway
    this.crimeBeacon = new THREE.PointLight(0xd41410, 0, 14, 1.4);
    this.crimeBeacon.position.set(-0.1, 2.5, -7.2);
    this.scene.add(this.crimeBeacon);

    // Le Veilleur peering out of the dark doorway during Idle Phase 3!
    this.monster = buildRealisticMonsterRig(this.textures);
    this.monster.root.position.set(-0.35, 0, -6.5);
    this.monster.root.visible = false;
    this.scene.add(this.monster.root);
  }

  _buildDustMotes() {
    const count = 210;
    const pos = new Float32Array(count * 3);
    this.dustSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.35) * 4.2;
      pos[i * 3 + 1] = 0.25 + Math.random() * 2.6;
      pos[i * 3 + 2] = -0.3 - Math.random() * 7.5;
      this.dustSpeeds[i] = 0.25 + Math.random() * 0.7;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: this.textures.createDustParticleTexture(),
        color: 0xe6c8b2,
        size: 0.038,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.scene.add(this.dustPoints);
  }

  _updateEcgScreen(dt) {
    const ctx = this.ecgCtx;
    const prevX = this.ecgCursorX;
    this.ecgCursorX = (this.ecgCursorX + dt * 78) % 256;

    // Fade old sweep band
    ctx.fillStyle = this.ecgFlatlined ? 'rgba(26, 4, 4, 0.16)' : 'rgba(5, 16, 9, 0.16)';
    ctx.fillRect(this.ecgCursorX, 0, 14, 128);

    const calcY = (x) => {
      if (this.ecgFlatlined) return 68 + (Math.random() - 0.5) * 3;
      const p = (x % 72) / 72;
      if (p > 0.42 && p < 0.47) return 66 - (p - 0.42) * 280;
      if (p >= 0.47 && p < 0.53) return 52 - (p - 0.47) * 800;
      if (p >= 0.53 && p < 0.59) return 10 + (p - 0.53) * 1450;
      if (p >= 0.59 && p < 0.65) return 96 - (p - 0.59) * 500;
      return 66 + Math.sin(x * 0.15) * 1.8;
    };

    if (this.ecgCursorX > prevX) {
      ctx.strokeStyle = this.ecgFlatlined ? '#e02820' : '#56e878';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(prevX, calcY(prevX));
      ctx.lineTo(this.ecgCursorX, calcY(this.ecgCursorX));
      ctx.stroke();
    }
    this.ecgTex.needsUpdate = true;
  }

  resize(width, height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    this.time += dt;
    this.idleTime += dt;

    // Gentle uneasy camera breathing focus on the surgical tray & shadowed hall
    this.camera.position.x = 0.08 + Math.sin(this.time * 0.36) * 0.03;
    this.camera.position.y = 1.38 + Math.sin(this.time * 0.64) * 0.015;
    this.camera.lookAt(0.2 + Math.sin(this.time * 0.28) * 0.03, 1.12, -3.5);

    this._updateEcgScreen(dt);

    // Subtle sinister pulsing inside the NÉCROLYSE-X9 serum flask
    const pulse = 0.85 + 0.25 * Math.sin(this.time * 2.8);
    this.vialLight.intensity = 4.0 * pulse;
    this.serumLiquidMat.emissiveIntensity = 1.35 * pulse;

    let aberration = 0.0022;
    let terror = 0.05;
    let glitch = 0;

    // ==================== PROGRESSIVE IDLE CRIME-SCENE ESCALATION ====================
    // Phase 1 (12s+): Blood starts dripping from ceiling onto the surgical tray and spreading!
    if (this.idleTime >= 12) {
      if (this.crimePhase < 1) {
        this.crimePhase = 1;
        this.audio?.playDoorCreak({ x: -0.4, y: 1.5, z: -5.8 }, true);
      }
      // Background door creaks slowly open
      this.bgDoorPivot.rotation.y += (1.15 - this.bgDoorPivot.rotation.y) * Math.min(1, dt * 0.45);

      // Periodic falling thick blood drops from ceiling
      if (this.idleTime >= this.nextDripTime && !this.dripActive) {
        this.dripActive = true;
        this.dripDropY = 2.65;
        this.fallingDrop.visible = true;
        this.fallingDrop.position.set(0.76 + (Math.random() - 0.5) * 0.14, this.dripDropY, -1.66);
      }
      if (this.dripActive) {
        this.dripDropY -= dt * 4.8;
        this.fallingDrop.position.y = this.dripDropY;
        if (this.dripDropY <= 0.99) {
          this.dripActive = false;
          this.fallingDrop.visible = false;
          this.nextDripTime = this.idleTime + 1.4 + Math.random() * 1.8;
          this.trayBloodScale = Math.min(1.0, this.trayBloodScale + 0.16);
          this.trayBloodPool.scale.setScalar(this.trayBloodScale);
          this.audio?.playWaterDrip({ x: 0.76, y: 1.0, z: -1.66 });
        }
      }
    }

    // Phase 2 (26s+): ECG flatlines red, rotating crimson crime beacon reveals crime tape & corpse blood!
    if (this.idleTime >= 26) {
      if (this.crimePhase < 2) {
        this.crimePhase = 2;
        this.ecgFlatlined = true;
        this.ecgLight.color.setHex(0xc8221c);
        this.crimeTapeGroup.visible = true;
        this.corpseGroup.visible = true;
        this.audio?.playDistantSlam({ x: -0.5, y: 1.5, z: -7.5 });
      }
      const beaconWave = 0.45 + 0.55 * Math.sin(this.time * 4.2);
      this.crimeBeacon.intensity = 15.0 * beaconWave;
      this.crimeBeacon.position.x = Math.sin(this.time * 2.4) * 1.2;
      terror = 0.25;
      aberration = 0.004;
    }

    // Phase 3 (42s+): Monster approaches doorway, strobes spotlight, peeks straight at you!
    if (this.idleTime >= 42) {
      if (this.crimePhase < 3) {
        this.crimePhase = 3;
        this.monsterPeekTimer = 2.6;
        this.audio?.playSightingStinger();
      }
      const cycle = (this.idleTime - 42) % 14;
      const peeking = cycle < 2.6;
      this.monster.root.visible = peeking;
      if (peeking) {
        this.monster.root.position.set(-0.22, 0, -4.95);
        this.monster.root.rotation.y = 0.08;
        this.monster.headPivot.rotation.z = Math.sin(this.time * 36) * 0.4;
        this.monster.jawGroup.rotation.x = 0.65;
        this.examSpot.intensity = Math.random() > 0.4 ? 22 : 2;
        terror = 0.72;
        glitch = 0.42;
        aberration = 0.01;
      } else {
        this.examSpot.intensity = 18.5 * (0.94 + Math.sin(this.time * 22) * 0.06);
      }
    } else {
      this.examSpot.intensity = 18.5 * (0.95 + Math.sin(this.time * 19) * 0.05);
    }

    // Drift dust motes softly through surgical spotlight shaft
    const posAttr = this.dustPoints.geometry.getAttribute('position');
    const arr = posAttr.array;
    for (let i = 0; i < this.dustSpeeds.length; i++) {
      const idx = i * 3;
      const spd = this.dustSpeeds[i];
      arr[idx] += Math.sin(this.time * 0.5 + i) * 0.03 * dt * spd;
      arr[idx + 1] += 0.035 * dt * spd;
      if (arr[idx + 1] > 2.85) arr[idx + 1] = 0.25;
    }
    posAttr.needsUpdate = true;

    return { aberration, terror, glitch };
  }
}
