import * as THREE from 'three';

/**
 * Realistic 3D Articulated First-Person Hands & Held Item Viewmodel.
 * Provides organic wrist inertia, breathing sway, realistic reach-and-grab animations
 * for picking up notes/keys/fuses/flashlight, syringe extraction plunges, paper reading,
 * dynamo shaking, and holding the bloodstained surgical knife!
 */

export class FirstPersonHands {
  constructor(camera, textures, isHospitalCoat = false) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xc29e86,
      roughness: 0.68,
      metalness: 0.02,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: isHospitalCoat ? 0xd2d8d6 : 0x242629,
      roughness: 0.85,
    });
    const steelMat = textures.getMaterial('morgueSteel', 1, 1);
    const rustMat = textures.getMaterial('rustedMetal', 1, 1);
    const woodMat = textures.getMaterial('darkWood', 1, 1);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe6f0f0,
      transparent: true,
      opacity: 0.36,
      roughness: 0.1,
    });

    // ==================== RIGHT HAND + FOREARM ====================
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.24, -0.26, -0.34);
    this.root.add(this.rightArm);

    const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.34, 10), sleeveMat);
    rForearm.rotation.x = Math.PI / 2;
    rForearm.position.set(0, -0.02, 0.18);
    const rWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.031, 0.07, 10), skinMat);
    rWrist.rotation.x = Math.PI / 2;
    rWrist.position.set(0, -0.015, 0.02);
    const rPalm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.034, 0.088), skinMat);
    rPalm.position.set(0, -0.01, -0.04);
    this.rightArm.add(rForearm, rWrist, rPalm);

    // Articulated right fingers & thumb
    this.rightFingers = new THREE.Group();
    this.rightFingers.position.set(0, -0.008, -0.082);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.006, 0.062, 6), skinMat);
      f.rotation.x = Math.PI / 2;
      f.position.set(-0.024 + i * 0.016, 0, -0.028);
      this.rightFingers.add(f);
    }
    this.rightThumb = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.007, 0.052, 6), skinMat);
    this.rightThumb.rotation.set(Math.PI / 2 - 0.3, 0, 0.5);
    this.rightThumb.position.set(-0.04, 0.008, -0.042);
    this.rightArm.add(this.rightFingers, this.rightThumb);

    // Held Prop A: Heavy Metal Flashlight (Right hand)
    this.flashlightMesh = new THREE.Group();
    this.flashlightMesh.position.set(-0.01, 0.015, -0.06);
    const flCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.21, 14), rustMat);
    flCyl.rotation.x = Math.PI / 2;
    const flHead = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.022, 0.055, 14), steelMat);
    flHead.rotation.x = Math.PI / 2;
    flHead.position.z = -0.11;
    this.flLensMat = new THREE.MeshBasicMaterial({ color: 0xffe4b2 });
    const flLens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 12), this.flLensMat);
    flLens.position.z = -0.139;
    flLens.rotation.y = Math.PI;
    this.flashlightMesh.add(flCyl, flHead, flLens);
    this.flashlightMesh.visible = false;
    this.rightArm.add(this.flashlightMesh);

    // Held Prop B: Glass & Steel Syringe (Act 1 Prologue!)
    this.syringeMesh = new THREE.Group();
    this.syringeMesh.position.set(-0.01, 0.02, -0.09);
    const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 12), glassMat);
    sBarrel.rotation.x = Math.PI / 2;
    this.syringeLiquidMat = new THREE.MeshStandardMaterial({
      color: 0x7c0808,
      emissive: 0x3b0404,
      emissiveIntensity: 0.6,
      roughness: 0.18,
    });
    this.syringeLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.11, 10), this.syringeLiquidMat);
    this.syringeLiquid.rotation.x = Math.PI / 2;
    this.syringeLiquid.position.z = -0.01;
    this.syringeLiquid.scale.y = 0.001; // Empty until sample drawn!
    this.syringePlunger = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.12, 8), steelMat);
    this.syringePlunger.rotation.x = Math.PI / 2;
    this.syringePlunger.position.z = 0.09;
    const sNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0008, 0.09, 6), steelMat);
    sNeedle.rotation.x = Math.PI / 2;
    sNeedle.position.z = -0.12;
    this.syringeMesh.add(sBarrel, this.syringeLiquid, this.syringePlunger, sNeedle);
    this.syringeMesh.visible = false;
    this.rightArm.add(this.syringeMesh);

    // ==================== LEFT HAND + FOREARM ====================
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.26, -0.32, -0.34);
    this.root.add(this.leftArm);

    const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.34, 10), sleeveMat);
    lForearm.rotation.x = Math.PI / 2;
    lForearm.position.set(0, -0.02, 0.18);
    const lPalm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.034, 0.088), skinMat);
    lPalm.position.set(0, -0.01, -0.04);
    this.leftArm.add(lForearm, lPalm);

    // Held Prop C: Blood-Stained Surgical Knife (Left hand when acquired in Act 2!)
    this.knifeMesh = new THREE.Group();
    this.knifeMesh.position.set(0.02, 0.02, -0.08);
    this.knifeMesh.rotation.set(0.18, 0.12, -0.22);
    const kHandle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.12), woodMat);
    const kBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.032, 0.21),
      new THREE.MeshStandardMaterial({ color: 0xd4d9dc, roughness: 0.18, metalness: 0.92 })
    );
    kBlade.position.set(0, 0.004, -0.155);
    const kBlood = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, 0.022, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x5c0404, roughness: 0.12 })
    );
    kBlood.position.set(0, 0.005, -0.19);
    this.knifeMesh.add(kHandle, kBlade, kBlood);
    this.knifeMesh.visible = false;
    this.leftArm.add(this.knifeMesh);

    // Held Prop D: Physical Paper Document raised when reading notes!
    this.paperMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.28, 0.004),
      new THREE.MeshStandardMaterial({ color: 0xcabaa0, roughness: 0.88 })
    );
    this.paperMesh.position.set(0.14, 0.14, -0.14);
    this.paperMesh.rotation.set(-0.18, 0.25, 0.05);
    this.paperMesh.visible = false;
    this.leftArm.add(this.paperMesh);

    // Animation state timers
    this.swayX = 0;
    this.swayY = 0;
    this.bob = 0;
    this.reachTimer = 0;
    this.shakeTimer = 0;
    this.switchTimer = 0;
    this.syringeTimer = 0;
    this.slashTimer = 0;
    this.readingPaper = false;
    this.visibleFlashlight = false;
    this.visibleSyringe = false;
    this.visibleKnife = false;
  }

  setFlashlightHeld(held, lit = true) {
    this.visibleFlashlight = held;
    this.flashlightMesh.visible = held;
    this.flLensMat.color.setHex(lit ? 0xffe4b2 : 0x1a1918);
    if (held) this.rightFingers.rotation.x = 0.85;
  }

  setSyringeState(held, fillFraction = 0, hexColor = 0x7c0808, emissiveHex = 0x2a0303) {
    this.visibleSyringe = held;
    this.syringeMesh.visible = held;
    this.syringeLiquid.scale.y = Math.max(0.001, Math.min(1, fillFraction));
    this.syringeLiquidMat.color.setHex(hexColor);
    this.syringeLiquidMat.emissive.setHex(emissiveHex);
    this.syringePlunger.position.z = 0.065 + fillFraction * 0.055;
    if (held) this.rightFingers.rotation.x = 0.72;
  }

  setKnifeHeld(held) {
    this.visibleKnife = held;
    this.knifeMesh.visible = held;
  }

  setReadingPaper(reading) {
    this.readingPaper = reading;
    this.paperMesh.visible = reading;
  }

  playReachGrab() {
    this.reachTimer = 0.42;
  }

  playFlashlightSwitch() {
    this.switchTimer = 0.2;
  }

  playDynamoShake() {
    this.shakeTimer = 0.45;
  }

  playSyringeDraw() {
    this.syringeTimer = 0.65;
  }

  playKnifeSlash() {
    this.slashTimer = 0.45;
  }

  update(dt, time, state = {}) {
    const {
      moving = false,
      sprinting = false,
      hiding = false,
      lookDeltaX = 0,
      lookDeltaY = 0,
      terror = 0,
    } = state;

    this.root.visible = !hiding;
    if (hiding) return;

    // Smooth inertia sway opposite camera look velocity
    const targetSwayX = Math.max(-0.045, Math.min(0.045, -lookDeltaX * 0.7));
    const targetSwayY = Math.max(-0.035, Math.min(0.035, lookDeltaY * 0.6));
    this.swayX += (targetSwayX - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (targetSwayY - this.swayY) * Math.min(1, dt * 10);

    const bobSpeed = moving ? (sprinting ? 12.2 : 7.4) : 1.5;
    const bobAmp = moving ? (sprinting ? 0.028 : 0.013) : 0.004;
    this.bob += dt * bobSpeed;
    const bx = Math.cos(this.bob * 0.5) * bobAmp;
    const by = Math.sin(this.bob) * bobAmp;
    const tremor = terror > 0.35 ? (terror - 0.35) * 0.008 : 0;

    // Right arm base pose (raised when holding flashlight or syringe, relaxed lower otherwise)
    let rx = (this.visibleFlashlight || this.visibleSyringe ? 0.22 : 0.32) + this.swayX + bx + (Math.random() - 0.5) * tremor;
    let ry = (this.visibleFlashlight || this.visibleSyringe ? -0.21 : -0.34) + this.swayY + by + (Math.random() - 0.5) * tremor;
    let rz = -0.33;
    let rRotX = sprinting ? -0.24 : 0;
    let rRotY = 0;

    // Reach & grab animation
    if (this.reachTimer > 0) {
      this.reachTimer = Math.max(0, this.reachTimer - dt);
      const p = Math.sin((this.reachTimer / 0.42) * Math.PI);
      rz -= p * 0.24;
      ry += p * 0.1;
      rx -= p * 0.08;
      this.rightFingers.rotation.x = 0.25 + p * 0.9;
    }

    // Flashlight switch thumb press
    if (this.switchTimer > 0) {
      this.switchTimer = Math.max(0, this.switchTimer - dt);
      const p = Math.sin((this.switchTimer / 0.2) * Math.PI);
      this.rightThumb.position.y = 0.008 - p * 0.012;
      rRotX -= p * 0.08;
    }

    // Dynamo vigorous wrist shake
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const w = Math.sin(time * 42) * (this.shakeTimer / 0.45);
      ry += w * 0.045;
      rRotX += w * 0.28;
    }

    // Syringe extraction plunge forward & back
    if (this.syringeTimer > 0) {
      this.syringeTimer = Math.max(0, this.syringeTimer - dt);
      const p = Math.sin((this.syringeTimer / 0.65) * Math.PI);
      rz -= p * 0.22;
      ry += p * 0.07;
      rx -= p * 0.09;
      rRotX += p * 0.12;
    }

    this.rightArm.position.set(rx, ry, rz);
    this.rightArm.rotation.set(rRotX, rRotY, 0);

    // Left arm pose (holds surgical knife or raises tattered paper document when reading!)
    let lx = (this.visibleKnife ? -0.23 : -0.34) + this.swayX - bx * 0.8;
    let ly = (this.visibleKnife ? -0.22 : -0.44) + this.swayY - by * 0.8;
    let lz = -0.34;
    let lRotX = 0;
    let lRotY = 0;

    if (this.readingPaper) {
      lx = -0.14 + Math.sin(time * 2.2) * 0.004;
      ly = -0.14 + Math.cos(time * 1.8) * 0.004;
      lz = -0.26;
      lRotX = 0.24;
    } else if (this.slashTimer > 0) {
      this.slashTimer = Math.max(0, this.slashTimer - dt);
      const p = Math.sin((this.slashTimer / 0.45) * Math.PI);
      lx += p * 0.28;
      ly += p * 0.12;
      lz -= p * 0.26;
      lRotX = -p * 0.85;
      lRotY = p * 0.65;
    }

    this.leftArm.position.set(lx, ly, lz);
    this.leftArm.rotation.set(lRotX, lRotY, 0);
  }
}
