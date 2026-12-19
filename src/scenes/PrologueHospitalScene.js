import * as THREE from 'three';
import { FirstPersonHands } from '../player/FirstPersonHands.js';
import { buildRealisticMonsterRig } from '../entities/VeilleurEntity.js';

/**
 * ACT 1 PROLOGUE — "THE NORMAL WORLD" (Hôpital Saint-Lazare, 21 Septembre 1987)
 * Playable sterile hospital room + adjacent biological laboratory:
 *  1. Speak to Dr. Laurent Vasseur next to sick patient Elena
 *  2. Pick up Sterile Syringe (with realistic 3D first-person hand animations!)
 *  3. Extract Avian Blood from the Chicken specimen cage
 *  4. Extract Hemolymph from the creepy pale Arachnid terrarium
 *  5. Collect the secret catalyst "NÉCROLYSE-X9"
 *  6. Synthesize the serum in the Centrifuge
 *  7. Hand the syringe to Dr. Vasseur -> triggers the chilling
 *     "2 DAYS LATER" Transformation & Devouring 3D Mini-Trailer -> "2 MONTHS LATER" -> Act 2!
 */

export class PrologueHospitalScene {
  constructor(textures, audio, input, bloodOverlay, callbacks) {
    this.textures = textures;
    this.audio = audio;
    this.input = input;
    this.bloodOverlay = bloodOverlay;
    this.callbacks = callbacks; // { t, onHudUpdate, onGoreActive, onTitleCard, onComplete }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcbd6d4);
    this.scene.fog = new THREE.FogExp2(0xbdcac8, 0.042);

    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 35);
    this.scene.add(this.camera);

    this.hands = new FirstPersonHands(this.camera, textures, true);

    this.time = 0;
    this.stepTimer = 0;
    this.ecgBeepTimer = 1.0;

    // Player state in clean hospital
    this.player = {
      pos: new THREE.Vector3(-3.2, 0, 2.2),
      yaw: -0.45,
      pitch: 0,
      eyeHeight: 1.62,
    };

    // Prologue quest state
    this.stage = 'talk_doc'; // talk_doc -> syringe -> samples -> mix -> give -> cutscene -> done
    this.hasSyringe = false;
    this.hasChicken = false;
    this.hasSpider = false;
    this.hasCatalyst = false;
    this.hasSerum = false;
    this.subtitle = '';
    this.subtitleTimer = 0;

    // Cutscene state ("2 DAYS LATER" Transformation & Devouring -> "2 MONTHS LATER")
    this.inCutscene = false;
    this.cutT = 0;
    this.cutPhase = 0;

    this.colliders = [];
    this.interactables = [];
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 2.9;

    this._buildHospitalAndLab();
  }

  _createHumanFaceTexture(isDoctor = true) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = isDoctor ? '#d4b299' : '#c6b4a6';
    ctx.fillRect(0, 0, 256, 128);
    // Hair top & back wrap
    ctx.fillStyle = isDoctor ? '#4f4a45' : '#1b1614';
    ctx.fillRect(0, 0, 256, 36);
    ctx.fillRect(0, 0, 74, 128);
    ctx.fillRect(182, 0, 74, 128);
    // Centered face features at u=0.5 (x=128)
    const fx = 128;
    const fy = 64;
    if (isDoctor) {
      // Eyebrows & anxious eyes
      ctx.fillStyle = '#3b332d';
      ctx.fillRect(fx - 24, fy - 16, 16, 3);
      ctx.fillRect(fx + 8, fy - 16, 16, 3);
      ctx.fillStyle = '#f2f0ec';
      ctx.beginPath();
      ctx.ellipse(fx - 16, fy - 7, 7, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(fx + 16, fy - 7, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241e1a';
      ctx.beginPath();
      ctx.arc(fx - 16, fy - 7, 2.8, 0, Math.PI * 2);
      ctx.arc(fx + 16, fy - 7, 2.8, 0, Math.PI * 2);
      ctx.fill();
      // Round wire-frame doctor glasses
      ctx.strokeStyle = '#3a3a3e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fx - 16, fy - 7, 10, 0, Math.PI * 2);
      ctx.moveTo(fx - 6, fy - 7);
      ctx.lineTo(fx + 6, fy - 7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx + 16, fy - 7, 10, 0, Math.PI * 2);
      ctx.stroke();
      // Subtle nose shadow & worried mouth + grey beard stubble
      ctx.fillStyle = 'rgba(72, 56, 48, 0.25)';
      ctx.beginPath();
      ctx.ellipse(fx, fy + 22, 22, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6b493c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx - 10, fy + 18);
      ctx.quadraticCurveTo(fx, fy + 14, fx + 10, fy + 18);
      ctx.stroke();
    } else {
      // Sick exhausted Elena: dark under-eye circles, closed trembling eyes, pale parted lips
      ctx.fillStyle = 'rgba(62, 42, 46, 0.45)';
      ctx.beginPath();
      ctx.ellipse(fx - 15, fy - 4, 11, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(fx + 15, fy - 4, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#261e1c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(fx - 22, fy - 6);
      ctx.quadraticCurveTo(fx - 15, fy - 2, fx - 8, fy - 6);
      ctx.moveTo(fx + 8, fy - 6);
      ctx.quadraticCurveTo(fx + 15, fy - 2, fx + 22, fy - 6);
      ctx.stroke();
      ctx.fillStyle = '#7c4c4a';
      ctx.beginPath();
      ctx.ellipse(fx, fy + 17, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 });
  }

  _buildHospitalAndLab() {
    // Textured realistic hospital plaster/tile walls & clean speckled clinical floor
    const tileFloorCanvas = document.createElement('canvas');
    tileFloorCanvas.width = 256;
    tileFloorCanvas.height = 256;
    const tf = tileFloorCanvas.getContext('2d');
    tf.fillStyle = '#aebbb9';
    tf.fillRect(0, 0, 256, 256);
    tf.strokeStyle = 'rgba(72, 86, 84, 0.35)';
    tf.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      tf.beginPath(); tf.moveTo(i, 0); tf.lineTo(i, 256); tf.stroke();
      tf.beginPath(); tf.moveTo(0, i); tf.lineTo(256, i); tf.stroke();
    }
    const floorTex = new THREE.CanvasTexture(tileFloorCanvas);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(7, 4);
    floorTex.colorSpace = THREE.SRGBColorSpace;

    const cleanWall = new THREE.MeshStandardMaterial({ color: 0xc9d4d2, roughness: 0.86 });
    const trimTeal = new THREE.MeshStandardMaterial({ color: 0x567b78, roughness: 0.68 });
    const trimDark = new THREE.MeshStandardMaterial({ color: 0x324244, roughness: 0.72 });
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.36, metalness: 0.08 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0xd4dedd, roughness: 0.92 });
    const steelMat = this.textures.getMaterial('morgueSteel', 1, 1);
    const whiteCloth = new THREE.MeshStandardMaterial({ color: 0xe2e8e6, roughness: 0.88 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2c4252, roughness: 0.82 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x232930, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4b299, roughness: 0.65 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xdff2f5,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
    });

    // Total interior footprint: X from -5.2 to +7.8 (width 13m), Z from -3.6 to +3.6 (depth 7.2m), H = 3.2m
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 7.4), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(1.3, 0, 0);
    this.scene.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 7.4), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(1.3, 3.2, 0);
    this.scene.add(ceil);

    // Overhead recessed hospital fluorescent fixture panels
    const fluorMat = new THREE.MeshBasicMaterial({ color: 0xf4fcfa });
    [-2.2, 4.4].forEach((fx) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.42), fluorMat);
      panel.position.set(fx, 3.16, 0);
      this.scene.add(panel);
    });

    const addWall = (x, y, z, w, h, d, mat = cleanWall, col = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      this.scene.add(m);
      if (col) {
        this.colliders.push({
          minX: x - w / 2,
          maxX: x + w / 2,
          minZ: z - d / 2,
          maxZ: z + d / 2,
        });
      }
      return m;
    };

    // Outer perimeter walls + baseboards + dark rainy night hospital window!
    addWall(1.3, 1.6, -3.6, 13.2, 3.2, 0.2);
    addWall(1.3, 1.6, 3.6, 13.2, 3.2, 0.2);
    addWall(-5.2, 1.6, 0, 0.2, 3.2, 7.4);
    addWall(7.8, 1.6, 0, 0.2, 3.2, 7.4);

    addWall(1.3, 0.55, -3.48, 12.9, 1.1, 0.04, trimTeal, false);
    addWall(1.3, 0.55, 3.48, 12.9, 1.1, 0.04, trimTeal, false);
    addWall(-5.08, 0.55, 0, 0.04, 1.1, 7.1, trimTeal, false);
    addWall(1.3, 1.11, -3.46, 12.9, 0.05, 0.06, trimDark, false);

    // Night window with venetian blinds on West wall
    const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.35), new THREE.MeshBasicMaterial({ color: 0x0b1218 }));
    winGlass.rotation.y = Math.PI / 2;
    winGlass.position.set(-5.08, 1.95, -0.4);
    this.scene.add(winGlass);
    for (let b = 0; b < 8; b++) {
      const blind = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 2.25), cleanWall);
      blind.position.set(-5.04, 2.52 - b * 0.16, -0.4);
      this.scene.add(blind);
    }

    // Partition wall dividing Patient Room (X < 1.0) and Bio-Lab (X > 1.0) with trimmed doorway
    addWall(1.0, 1.6, -2.35, 0.22, 3.2, 2.5);
    addWall(1.0, 1.6, 2.35, 0.22, 3.2, 2.5);
    addWall(1.0, 2.8, 0, 0.22, 0.8, 2.2, cleanWall, false);
    addWall(1.0, 1.2, -1.08, 0.28, 2.4, 0.08, trimDark, false);
    addWall(1.0, 1.2, 1.08, 0.28, 2.4, 0.08, trimDark, false);

    // ==================== ROOM 1: ELENA'S HOSPITAL ROOM ====================
    // Detailed Hospital Bed with headboard, footboard, steel side safety rails, and pillow!
    addWall(-2.6, 0.35, -1.65, 2.15, 0.45, 1.08, steelMat, true);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.22, 1.0), whiteCloth);
    mattress.position.set(-2.6, 0.68, -1.65);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 1.12), steelMat);
    headboard.position.set(-3.66, 0.62, -1.65);
    const footboard = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.92, 1.12), steelMat);
    footboard.position.set(-1.54, 0.46, -1.65);
    const railF = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.04, 0.04), steelMat);
    railF.position.set(-2.6, 0.96, -1.14);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.66), whiteCloth);
    pillow.position.set(-3.36, 0.84, -1.65);
    this.scene.add(mattress, headboard, footboard, railF, pillow);

    // Sick Patient ELENA lying under hospital sheet with realistic painted face!
    this.elenaGroup = new THREE.Group();
    this.elenaGroup.position.set(-2.6, 0.82, -1.65);
    const eSheet = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 1.38, 14), whiteCloth);
    eSheet.scale.set(1.0, 1.0, 1.45);
    eSheet.rotation.z = Math.PI / 2;
    eSheet.position.set(0.18, 0.06, 0);
    const eHeadGeo = new THREE.SphereGeometry(0.135, 20, 18);
    eHeadGeo.rotateY(-Math.PI / 2);
    const eHead = new THREE.Mesh(eHeadGeo, this._createHumanFaceTexture(false));
    eHead.position.set(-0.72, 0.15, 0);
    eHead.rotation.set(-0.4, Math.PI / 2, 0);
    this.elenaGroup.add(eSheet, eHead);
    this.scene.add(this.elenaGroup);

    // IV Stand + Clear Drip Bag next to Elena
    const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.05, 8), steelMat);
    ivPole.position.set(-3.72, 1.02, -2.25);
    const ivBag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.05), glassMat);
    ivBag.position.set(-3.62, 1.82, -2.25);
    this.scene.add(ivPole, ivBag);

    // Live Bedside ECG Monitor with real canvas waveform
    const ecgC = document.createElement('canvas');
    ecgC.width = 256;
    ecgC.height = 128;
    this.ecgCtx = ecgC.getContext('2d');
    this.ecgCtx.fillStyle = '#07140b';
    this.ecgCtx.fillRect(0, 0, 256, 128);
    this.ecgTex = new THREE.CanvasTexture(ecgC);
    this.ecgTex.colorSpace = THREE.SRGBColorSpace;
    this.ecgCursorX = 0;

    const monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.1, 0.36), steelMat);
    monitorStand.position.set(-1.35, 0.55, -2.55);
    const monitorBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.34), trimDark);
    monitorBox.position.set(-1.35, 1.28, -2.55);
    this.ecgMat = new THREE.MeshBasicMaterial({ map: this.ecgTex });
    const monitorScr = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.24), this.ecgMat);
    monitorScr.position.set(-1.35, 1.28, -2.375);
    this.scene.add(monitorStand, monitorBox, monitorScr);

    // ANATOMICAL DR. LAURENT VASSEUR (neck, shoulders, arms, clipboard, stethoscope, painted face & glasses!)
    this.doctorGroup = new THREE.Group();
    this.doctorGroup.position.set(-1.75, 0, -0.55);
    this.doctorGroup.rotation.y = -0.35;

    const dLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.82, 10), pantsMat);
    dLegL.position.set(-0.1, 0.41, 0);
    const dLegR = dLegL.clone();
    dLegR.position.x = 0.1;
    const dTorso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.22), whiteCloth);
    dTorso.position.set(0, 1.14, 0);
    const dCoatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.56, 12), whiteCloth);
    dCoatSkirt.scale.set(1.05, 1, 0.62);
    dCoatSkirt.position.set(0, 0.72, 0);
    const dShirtV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.23), shirtMat);
    dShirtV.position.set(0, 1.32, 0.005);
    const dNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.12, 10), skinMat);
    dNeck.position.set(0, 1.54, 0);
    const steth = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 6, 16, Math.PI), trimDark);
    steth.position.set(0, 1.46, 0.08);
    steth.rotation.x = Math.PI * 0.62;

    // Articulated Doctor Arms + Clipboard in left hand
    const dArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.62, 10), whiteCloth);
    dArmL.position.set(-0.27, 1.18, 0.06);
    dArmL.rotation.set(-0.45, 0, 0.14);
    const dHandL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    dHandL.position.set(-0.26, 0.96, 0.24);
    const dClip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.28), trimDark);
    dClip.position.set(-0.2, 0.98, 0.3);
    dClip.rotation.x = 0.45;
    const dArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.62, 10), whiteCloth);
    dArmR.position.set(0.27, 1.16, 0.02);
    dArmR.rotation.z = -0.14;
    const dHandR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    dHandR.position.set(0.31, 0.85, 0.04);

    // Sculpted head with painted human face + glasses facing +Z!
    const dHeadGeo = new THREE.SphereGeometry(0.132, 22, 18);
    dHeadGeo.rotateY(-Math.PI / 2);
    const dHead = new THREE.Mesh(dHeadGeo, this._createHumanFaceTexture(true));
    dHead.scale.set(0.92, 1.08, 0.98);
    dHead.position.y = 1.69;

    this.doctorGroup.add(dLegL, dLegR, dTorso, dCoatSkirt, dShirtV, dNeck, steth, dArmL, dHandL, dClip, dArmR, dHandR, dHead);
    this.scene.add(this.doctorGroup);
    this.colliders.push({ minX: -2.05, maxX: -1.45, minZ: -0.85, maxZ: -0.25 });

    this.interactables.push({
      id: 'doctor',
      type: 'doctor',
      mesh: dTorso,
      pos: new THREE.Vector3(-1.75, 1.35, -0.55),
    });

    // Medical Trolley holding STERILE SYRINGE
    addWall(-0.15, 0.45, 1.85, 0.92, 0.9, 0.58, steelMat, true);
    this.trolleySyringe = new THREE.Group();
    this.trolleySyringe.position.set(-0.15, 0.94, 1.85);
    const tsBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 10), glassMat);
    tsBar.rotation.z = Math.PI / 2;
    const tsNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.002, 0.12, 6), steelMat);
    tsNeedle.rotation.z = Math.PI / 2;
    tsNeedle.position.x = -0.16;
    this.trolleySyringe.add(tsBar, tsNeedle);
    this.scene.add(this.trolleySyringe);

    this.interactables.push({
      id: 'pickup_syringe',
      type: 'syringe',
      mesh: tsBar,
      object3D: this.trolleySyringe,
      pos: this.trolleySyringe.position.clone(),
    });

    // ==================== ROOM 2: BIOLOGICAL LABORATORY ====================
    // Lab Bench North (Chicken Specimen Cage + Arachnid Terrarium)
    addWall(4.3, 0.45, -2.85, 5.2, 0.9, 1.15, steelMat, true);

    // 1. CHICKEN SPECIMEN CAGE (Avian Blood Source)
    const cageX = 2.85;
    const cageZ = -2.85;
    const cageBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.78, 0.82),
      new THREE.MeshStandardMaterial({ color: 0x626b6b, wireframe: true })
    );
    cageBox.position.set(cageX, 1.3, cageZ);
    this.scene.add(cageBox);

    // Sculpted 3D Chicken / Hen specimen moving inside the cage
    this.chickenGroup = new THREE.Group();
    this.chickenGroup.position.set(cageX, 0.98, cageZ);
    const chFeather = new THREE.MeshStandardMaterial({ color: 0xdfd8c8, roughness: 0.85 });
    const chComb = new THREE.MeshStandardMaterial({ color: 0xb8241d, roughness: 0.5 });
    const chBeak = new THREE.MeshStandardMaterial({ color: 0xdca030, roughness: 0.5 });
    const chBody = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), chFeather);
    chBody.scale.set(1.3, 0.92, 0.88);
    chBody.position.y = 0.18;
    const chHead = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), chFeather);
    chHead.position.set(0.22, 0.36, 0);
    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.025), chComb);
    comb.position.set(0.22, 0.45, 0);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 6), chBeak);
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.32, 0.35, 0);
    this.chickenGroup.add(chBody, chHead, comb, beak);
    this.scene.add(this.chickenGroup);

    this.interactables.push({
      id: 'station_chicken',
      type: 'chicken',
      mesh: chBody,
      pos: new THREE.Vector3(cageX, 1.25, cageZ + 0.3),
    });

    // 2. ARACHNID TERRARIUM (Creepy pale 8-legged spider specimen resembling the monster!)
    const spiX = 5.45;
    const spiZ = -2.85;
    const tank = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.78, 0.86), glassMat);
    tank.position.set(spiX, 1.3, spiZ);
    const tankBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.14, 0.08, 0.82),
      new THREE.MeshStandardMaterial({ color: 0x3b3128, roughness: 0.95 })
    );
    tankBase.position.set(spiX, 0.94, spiZ);
    this.scene.add(tank, tankBase);

    this.spiderGroup = new THREE.Group();
    this.spiderGroup.position.set(spiX, 1.06, spiZ);
    const spSkin = this.textures.getMaterial('monsterSkin', 1, 1);
    const spAbdomen = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), spSkin);
    spAbdomen.scale.set(0.9, 0.78, 1.35);
    spAbdomen.position.z = -0.1;
    const spHead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), spSkin);
    spHead.position.z = 0.08;
    // Hollow dark spider eyes
    const spEyeMat = new THREE.MeshBasicMaterial({ color: 0x050101 });
    for (let e = -1; e <= 1; e++) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), spEyeMat);
      eye.position.set(e * 0.032, 0.025, 0.155);
      this.spiderGroup.add(eye);
    }
    this.spiderLegs = [];
    for (let side of [-1, 1]) {
      for (let l = 0; l < 4; l++) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.004, 0.42, 6), spSkin);
        leg.position.set(side * 0.18, 0.02, -0.14 + l * 0.09);
        leg.rotation.z = side * 0.95;
        leg.rotation.y = (l - 1.5) * 0.25;
        this.spiderGroup.add(leg);
        this.spiderLegs.push(leg);
      }
    }
    this.spiderGroup.add(spAbdomen, spHead);
    this.scene.add(this.spiderGroup);

    this.interactables.push({
      id: 'station_spider',
      type: 'spider',
      mesh: tank,
      pos: new THREE.Vector3(spiX, 1.25, spiZ + 0.3),
    });

    // 3. SECRET CATALYST SAFE ("NÉCROLYSE-X9") + CENTRIFUGE SYNTHESIS BENCH (South Lab)
    addWall(4.5, 0.45, 2.85, 4.8, 0.9, 1.05, steelMat, true);

    this.catalystObj = new THREE.Group();
    this.catalystObj.position.set(3.2, 1.04, 2.75);
    const catGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 14), glassMat);
    const catCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.16, 12),
      new THREE.MeshStandardMaterial({ color: 0xd43818, emissive: 0xc2280e, emissiveIntensity: 1.5 })
    );
    this.catalystObj.add(catGlass, catCore);
    this.scene.add(this.catalystObj);
    const catLight = new THREE.PointLight(0xd43414, 2.2, 3.2);
    catLight.position.set(3.2, 1.25, 2.75);
    this.scene.add(catLight);
    this.catalystLight = catLight;

    this.interactables.push({
      id: 'pickup_catalyst',
      type: 'catalyst',
      mesh: catCore,
      object3D: this.catalystObj,
      pos: new THREE.Vector3(3.2, 1.15, 2.55),
    });

    // Centrifuge Synthesizer
    const centBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.36, 18), trimTeal);
    centBase.position.set(5.4, 1.08, 2.75);
    this.centRotor = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 14), steelMat);
    this.centRotor.position.set(5.4, 1.28, 2.75);
    this.scene.add(centBase, this.centRotor);

    this.interactables.push({
      id: 'station_centrifuge',
      type: 'centrifuge',
      mesh: centBase,
      pos: new THREE.Vector3(5.4, 1.2, 2.55),
    });

    // ==================== BRIGHT CLINICAL LIGHTING (NORMAL WORLD) ====================
    this.ambLight = new THREE.AmbientLight(0xdde8e6, 0.72);
    this.scene.add(this.ambLight);

    this.hospLight1 = new THREE.PointLight(0xf2faf8, 16.5, 16, 1.4);
    this.hospLight1.position.set(-2.2, 2.95, 0);
    this.hospLight2 = new THREE.PointLight(0xeef8f6, 17.5, 16, 1.4);
    this.hospLight2.position.set(4.4, 2.95, 0);
    this.scene.add(this.hospLight1, this.hospLight2);

    // Monster rig hidden until "2 DAYS LATER" Transformation Cutscene!
    this.monster = buildRealisticMonsterRig(this.textures);
    this.monster.root.visible = false;
    this.scene.add(this.monster.root);

    // Cutscene crimson blood pool & splatter (hidden until transformation!)
    this.cutBloodPool = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      this.textures.createBloodPoolMaterial(8)
    );
    this.cutBloodPool.rotation.x = -Math.PI / 2;
    this.cutBloodPool.position.set(-1.9, 0.015, -0.75);
    this.cutBloodPool.visible = false;
    this.scene.add(this.cutBloodPool);
  }

  reset() {
    this.player.pos.set(-3.2, 0, 2.2);
    this.player.yaw = -0.42;
    this.player.pitch = -0.05;
    this.stage = 'talk_doc';
    this.hasSyringe = false;
    this.hasChicken = false;
    this.hasSpider = false;
    this.hasCatalyst = false;
    this.hasSerum = false;
    this.inCutscene = false;
    this.cutT = 0;
    this.cutPhase = 0;

    this.trolleySyringe.visible = true;
    this.catalystObj.visible = true;
    this.catalystLight.intensity = 2.2;
    this.elenaGroup.visible = true;
    this.doctorGroup.visible = true;
    this.doctorGroup.rotation.set(0, -0.35, 0);
    this.doctorGroup.position.set(-1.75, 0, -0.55);
    this.monster.root.visible = false;
    this.cutBloodPool.visible = false;

    // Restore clean sterile normal hospital mood
    this.scene.background.setHex(0xcbd6d4);
    this.scene.fog.color.setHex(0xbdcac8);
    this.scene.fog.density = 0.042;
    this.ambLight.color.setHex(0xdde8e6);
    this.ambLight.intensity = 0.72;
    this.hospLight1.color.setHex(0xf2faf8);
    this.hospLight1.intensity = 16.5;
    this.hospLight2.intensity = 17.5;
    this.ecgMat.color.setHex(0xffffff);

    this.hands.setFlashlightHeld(false);
    this.hands.setKnifeHeld(false);
    this.hands.setSyringeState(false);

    const p = this.callbacks.t().prologue;
    this.showSubtitle(p.objTalk, 5.0);
    this.callbacks.onGoreActive(false);
  }

  showSubtitle(text, dur = 4.6) {
    this.subtitle = text;
    this.subtitleTimer = dur;
  }

  _getObjectiveText() {
    const p = this.callbacks.t().prologue;
    if (this.inCutscene) return '';
    if (this.stage === 'talk_doc') return p.objTalk;
    if (this.stage === 'syringe') return p.objSyringe;
    if (this.stage === 'samples') {
      const done = [this.hasChicken, this.hasSpider, this.hasCatalyst].filter(Boolean).length;
      return `${p.objSamples} (${done}/3)`;
    }
    if (this.stage === 'mix') return p.objMix;
    return p.objGive;
  }

  _resolveCollision(pos, r = 0.34) {
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          const d = Math.sqrt(d2);
          if (d > 0.0001) {
            pos.x += (dx / d) * (r - d);
            pos.z += (dz / d) * (r - d);
          }
        }
      }
    }
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    this.time += dt;
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.subtitle = '';
    }

    // Animate live bedside ECG heartbeat trace & hospital life!
    if (this.ecgCtx) {
      const prevX = this.ecgCursorX;
      this.ecgCursorX = (this.ecgCursorX + dt * 76) % 256;
      this.ecgCtx.fillStyle = this.inCutscene ? 'rgba(28, 4, 4, 0.18)' : 'rgba(6, 18, 10, 0.16)';
      this.ecgCtx.fillRect(this.ecgCursorX, 0, 14, 128);
      const yAt = (x) => {
        if (this.inCutscene) return 66 + (Math.random() - 0.5) * 4;
        const p = (x % 72) / 72;
        if (p > 0.44 && p < 0.5) return 66 - (p - 0.44) * 580;
        if (p >= 0.5 && p < 0.56) return 31 + (p - 0.5) * 1050;
        if (p >= 0.56 && p < 0.62) return 94 - (p - 0.56) * 460;
        return 66;
      };
      if (this.ecgCursorX > prevX) {
        this.ecgCtx.strokeStyle = this.inCutscene ? '#e0241c' : '#58eb7c';
        this.ecgCtx.lineWidth = 2.4;
        this.ecgCtx.beginPath();
        this.ecgCtx.moveTo(prevX, yAt(prevX));
        this.ecgCtx.lineTo(this.ecgCursorX, yAt(this.ecgCursorX));
        this.ecgCtx.stroke();
      }
      this.ecgTex.needsUpdate = true;
    }
    this.elenaGroup.position.x = -2.6 + Math.sin(this.time * 18) * 0.008;
    this.chickenGroup.rotation.y = Math.sin(this.time * 1.4) * 0.55;
    this.spiderGroup.rotation.y = Math.sin(this.time * 0.9) * 0.45;
    this.spiderLegs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(this.time * 9 + i) * 0.14;
    });

    if (this.inCutscene) {
      return this._updateTransformationCutscene(dt);
    }

    // Steady soft hospital ECG beep
    this.ecgBeepTimer -= dt;
    if (this.ecgBeepTimer <= 0) {
      this.ecgBeepTimer = 1.15;
      this.audio.playMenuTick();
    }

    // First-person movement & smooth camera look
    const inp = this.input;
    this.player.yaw -= inp.lookX;
    this.player.pitch = Math.max(-1.15, Math.min(1.15, this.player.pitch - inp.lookY));

    const inputMag = Math.min(1, Math.hypot(inp.moveX, inp.moveY));
    if (inputMag > 0.02) {
      const fwdX = -Math.sin(this.player.yaw);
      const fwdZ = -Math.cos(this.player.yaw);
      const rightX = Math.cos(this.player.yaw);
      const rightZ = -Math.sin(this.player.yaw);
      const mf = -inp.moveY;
      const mr = inp.moveX;
      const len = Math.max(1, Math.hypot(mf, mr));
      const spd = (inp.isHeld('l3') ? 3.8 : 2.65) * inputMag;
      this.player.pos.x += ((fwdX * mf + rightX * mr) / len) * spd * dt;
      this.player.pos.z += ((fwdZ * mf + rightZ * mr) / len) * spd * dt;
      this._resolveCollision(this.player.pos, 0.34);

      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.48;
        this.audio.playFootstep(false, true);
      }
    }

    this.camera.position.set(this.player.pos.x, this.player.eyeHeight, this.player.pos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.player.yaw;
    this.camera.rotation.x = this.player.pitch;
    this.camera.rotation.z = 0;

    this.hands.update(dt, this.time, {
      moving: inputMag > 0.05,
      sprinting: inp.isHeld('l3'),
      lookDeltaX: inp.lookX,
      lookDeltaY: inp.lookY,
      terror: 0,
    });

    // Interaction raycast + aim assist
    const target = this._findTarget();
    if (target && inp.justPressed('cross')) {
      this._executeAction(target);
    }

    this.callbacks.onHudUpdate({
      hiding: false,
      holdingBreath: false,
      breath: 1,
      hasFlashlight: false,
      battery: 1,
      flashlightOn: false,
      target: target ? { icon: 'cross', text: target.label, isHold: false } : null,
      exitHoldProgress: 0,
      subtitle: this.subtitle,
      objectiveBanner: this._getObjectiveText(),
      terror: 0,
      showVitals: false,
    });

    return { aberration: 0.0012, terror: 0, glitch: 0, redPulse: 0, exposure: 1.0 };
  }

  _findTarget() {
    const t = this.callbacks.t();
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);

    let best = null;
    let bestDot = 0.8;
    for (const it of this.interactables) {
      if (it.type === 'syringe' && (this.hasSyringe || this.stage === 'talk_doc')) continue;
      if (it.type === 'chicken' && (!this.hasSyringe || this.hasChicken)) continue;
      if (it.type === 'spider' && (!this.hasSyringe || this.hasSpider)) continue;
      if (it.type === 'catalyst' && (!this.hasSyringe || this.hasCatalyst)) continue;
      if (it.type === 'centrifuge' && (!this.hasChicken || !this.hasSpider || !this.hasCatalyst || this.hasSerum)) continue;
      if (it.type === 'doctor' && this.stage !== 'talk_doc' && !this.hasSerum) continue;

      const dist = it.pos.distanceTo(this.camera.position);
      if (dist > 2.85) continue;
      const toIt = it.pos.clone().sub(this.camera.position).normalize();
      const dot = toIt.dot(camDir);
      if (dot > bestDot) {
        bestDot = dot;
        let label = '';
        if (it.type === 'doctor') label = this.hasSerum ? t.prompts.giveSyringe : t.prompts.talkDoctor;
        else if (it.type === 'syringe') label = t.prompts.takeSyringe;
        else if (it.type === 'chicken') label = t.prompts.extractChicken;
        else if (it.type === 'spider') label = t.prompts.extractSpider;
        else if (it.type === 'catalyst') label = t.prompts.takeCatalyst;
        else if (it.type === 'centrifuge') label = t.prompts.mixSerum;
        best = { ...it, label };
      }
    }
    return best;
  }

  _executeAction(item) {
    const p = this.callbacks.t().prologue;

    if (item.type === 'doctor' && this.stage === 'talk_doc') {
      this.stage = 'syringe';
      this.audio.playPickup();
      this.input.pulseClick(0.22);
      this.showSubtitle(p.docIntro, 8.5);
    } else if (item.type === 'syringe') {
      this.hasSyringe = true;
      this.trolleySyringe.visible = false;
      this.stage = 'samples';
      this.hands.playReachGrab();
      this.hands.setSyringeState(true, 0.02);
      this.audio.playPickup();
      this.input.pulseClick(0.28);
      this.showSubtitle(p.gotSyringe, 4.5);
    } else if (item.type === 'chicken') {
      this.hasChicken = true;
      this.hands.playSyringeDraw();
      this.hands.setSyringeState(true, this.hasSpider ? 0.72 : 0.42, 0x8a0c0c, 0x320303);
      this.audio.playPickup();
      this.input.pulseClick(0.32);
      this.showSubtitle(p.gotChicken, 3.8);
      this._checkReadyToMix();
    } else if (item.type === 'spider') {
      this.hasSpider = true;
      this.hands.playSyringeDraw();
      this.hands.setSyringeState(true, this.hasChicken ? 0.75 : 0.45, 0x5c0a38, 0x260418);
      this.audio.playSightingStinger();
      this.input.pulseThud(0.45);
      this.showSubtitle(p.gotSpider, 4.2);
      this._checkReadyToMix();
    } else if (item.type === 'catalyst') {
      this.hasCatalyst = true;
      this.catalystObj.visible = false;
      this.catalystLight.intensity = 0;
      this.hands.playReachGrab();
      this.audio.playPickup();
      this.input.pulseClick(0.32);
      this.showSubtitle(p.gotCatalyst, 3.8);
      this._checkReadyToMix();
    } else if (item.type === 'centrifuge') {
      this.hasSerum = true;
      this.stage = 'give';
      this.hands.playSyringeDraw();
      this.hands.setSyringeState(true, 1.0, 0xb8140e, 0x94100a);
      this.audio.playFuseSlot(false);
      this.input.pulseThud(0.5);
      this.showSubtitle(p.mixedSerum, 5.0);
    } else if (item.type === 'doctor' && this.hasSerum) {
      this.hands.playReachGrab();
      this.hands.setSyringeState(false);
      this.showSubtitle(p.docInject, 3.2);
      this.audio.playMenuConfirm();
      this._startTransformationCutscene();
    }
  }

  _checkReadyToMix() {
    if (this.hasChicken && this.hasSpider && this.hasCatalyst) {
      this.stage = 'mix';
    }
  }

  _startTransformationCutscene() {
    this.inCutscene = true;
    this.cutT = 0;
    this.cutPhase = 0;
    this.hands.root.visible = false;
    this.callbacks.onHudUpdate({
      hiding: false,
      target: null,
      subtitle: '',
      objectiveBanner: '',
      terror: 0.2,
    });
  }

  /**
   * 12-second chilling in-engine Mini-Trailer:
   *  0.0 - 2.6s : "2 DAYS LATER" black title card
   *  2.6 - 5.4s : Strobing hospital room, Dr. Vasseur paralyzed in terror, Elena convulsing & screaming
   *  5.4 - 9.2s : Elena mutates into LE VEILLEUR, leaps on Dr. Vasseur & devours him in arterial blood!
   *  9.2 - 12.2s: "2 MONTHS LATER" card -> Seamless launch into Act 2 Nightmare Pavillon 04!
   */
  _updateTransformationCutscene(dt) {
    this.cutT += dt;
    const t = this.cutT;
    const p = this.callbacks.t().prologue;

    let aberration = 0.003;
    let terror = 0.2;
    let glitch = 0;
    let redPulse = 0;

    if (t < 2.6) {
      // Phase 0: "2 JOURS PLUS TARD"
      if (this.cutPhase < 1) {
        this.cutPhase = 1;
        this.callbacks.onTitleCard({ main: p.twoDaysLater, sub: 'CHAMBRE D\'ÉLÉNA', style: 'trailer' });
        this.scene.background.setHex(0x040202);
        this.scene.fog.color.setHex(0x050202);
        this.scene.fog.density = 0.14;
        this.ambLight.intensity = 0.1;
        this.hospLight1.color.setHex(0x9ec8aa);
        this.hospLight1.intensity = 0;
        this.hospLight2.intensity = 0;
        this.ecgMat.color.setHex(0xffffff);
      }
      return { aberration: 0.002, terror: 0.2, glitch: 0, redPulse: 0, exposure: 0.2 };
    }

    if (t < 5.4) {
      // Phase 1: Paralyzed Dr. Vasseur watches Elena violently convulsing & screaming!
      if (this.cutPhase < 2) {
        this.cutPhase = 2;
        this.callbacks.onTitleCard(null);
        this.audio.playSightingStinger();
        this.input.pulseThud(0.8);
      }
      const strobe = Math.sin(t * 34) > 0 ? 18 : 1.5;
      this.hospLight1.color.setHex(Math.sin(t * 22) > 0 ? 0xa0d4b0 : 0xcc1812);
      this.hospLight1.intensity = strobe;

      // Elena violently levitates/convulses on the bed
      this.elenaGroup.position.y = 0.92 + Math.sin(t * 48) * 0.14;
      this.elenaGroup.rotation.z = (Math.random() - 0.5) * 0.28;
      // Doctor steps back paralyzed
      this.doctorGroup.position.set(-1.55, 0, -0.3 + (t - 2.6) * 0.15);

      this.camera.position.set(-0.2, 1.55, 1.85);
      this.camera.lookAt(-2.35, 1.15, -1.4);
      terror = 0.72;
      aberration = 0.009;
      glitch = 0.35;
    } else if (t < 9.2) {
      // Phase 2: TRANSFORMATION INTO LE VEILLEUR + DEVOURING DR. VASSEUR IN BLOOD!
      if (this.cutPhase < 3) {
        this.cutPhase = 3;
        this.elenaGroup.visible = false;
        this.monster.root.visible = true;
        this.cutBloodPool.visible = true;
        this.audio.playJumpscare();
        this.audio.playGoreExplosion();
        this.input.pulseTerrorBurst(1800);
        this.bloodOverlay.triggerHeadExplosionSplatter();
        // Activate optional Gore Blur filter if user enabled it in Settings!
        this.callbacks.onGoreActive(true);
      }

      const u = t - 5.4;
      this.hospLight1.color.setHex(0xd4120e);
      this.hospLight1.intensity = Math.sin(t * 52) > -0.2 ? 22 : 2;

      // Doctor knocked flat onto the blood-soaked floor
      this.doctorGroup.rotation.x = Math.PI / 2;
      this.doctorGroup.position.set(-1.8, 0.2, -0.55);

      // Le Veilleur hunched violently over Dr. Vasseur tearing & lunging!
      this.monster.root.position.set(-2.05, 0, -0.95);
      this.monster.root.rotation.y = 0.5;
      this.monster.torsoPivot.rotation.x = 0.75 + Math.sin(t * 28) * 0.22;
      this.monster.headPivot.rotation.z = (Math.random() - 0.5) * 0.8;
      this.monster.jawGroup.rotation.x = 0.85;
      this.monster.armL.rotation.x = -1.2 + Math.sin(t * 32) * 0.5;
      this.monster.armR.rotation.x = -1.2 - Math.sin(t * 32) * 0.5;

      this.camera.position.set(-0.65 + (Math.random() - 0.5) * 0.08, 1.38 + (Math.random() - 0.5) * 0.08, 1.15 - u * 0.14);
      this.camera.lookAt(-1.95, 0.95, -0.75);
      terror = 1.0;
      aberration = 0.022;
      glitch = 0.85;
      redPulse = 0.95;
    } else if (t < 12.6) {
      // Phase 3: "2 MOIS PLUS TARD" transition into Nightmare Pavillon 04
      if (this.cutPhase < 4) {
        this.cutPhase = 4;
        this.bloodOverlay.startFadeOut();
        this.callbacks.onGoreActive(false);
        this.callbacks.onTitleCard({
          main: p.twoMonthsLater,
          sub: p.twoMonthsSub,
          style: 'trailer',
        });
      }
      return { aberration: 0.002, terror: 0.15, glitch: 0, redPulse: 0, exposure: 0.1 };
    } else {
      this.inCutscene = false;
      this.callbacks.onTitleCard(null);
      this.callbacks.onComplete();
    }

    return { aberration, terror, glitch, redPulse, exposure: 1.15 };
  }
}
