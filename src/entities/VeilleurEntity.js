import * as THREE from 'three';
import { cellToWorld } from '../world/PavillonWorld.js';

/**
 * LE VEILLEUR v2 — Anatomically Horrifying, Ultra-Realistic Sculpted Stalker Entity.
 * Upgrades:
 * - Sculpted gaunt skull with brow ridge, sunken cheekbones, deep blackened orbital sockets,
 *   bloodshot wet recessed eyes, torn lipless mouth filled with irregular jagged blackened teeth,
 *   dark arterial blood dripping down chin & clawed hands, wispy tangled dark hair strands
 * - Protruding emaciated ribcage ridges & curved dorsal spine vertebrae beneath shredded dark rags
 * - Reusable buildMonsterMesh() + 3D physics explodeHead() for the PXR GAME Intro/Trailer!
 * - Multi-state stealth-horror stalker AI (DORMANT -> GLIMPSE -> PATROL -> INVESTIGATE -> LOCKER_STALK -> CHASE -> GRAB)
 */

const PATROL_CELLS = [
  [7, 9],
  [7, 5],
  [7, 2],
  [4, 4],
  [2, 4],
  [5, 1],
  [9, 1],
  [9, 4],
  [11, 7],
  [12, 3],
];

export function buildRealisticMonsterRig(textures) {
  const skinMat = textures.getMaterial('monsterSkin', 1, 1);
  const ragMat = textures.getMaterial('monsterRag', 1, 1);
  const cavityMat = new THREE.MeshBasicMaterial({ color: 0x050101 });
  const bloodWetMat = new THREE.MeshStandardMaterial({
    color: 0x4e0303,
    emissive: 0x180101,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.08,
  });
  const gumMat = new THREE.MeshStandardMaterial({
    color: 0x3b0707,
    roughness: 0.22,
  });
  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xb4a482,
    roughness: 0.45,
  });
  const eyeballMat = new THREE.MeshStandardMaterial({
    color: 0x8b7e76,
    roughness: 0.06,
    metalness: 0.15,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x040202 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x0e0c0b,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Subtle close-range sickly rim light around face
  const faceLight = new THREE.PointLight(0x9a826c, 0, 3.6);
  faceLight.position.set(0, 2.05, 0.48);
  root.add(faceLight);

  // 1. Gaunt asymmetrical legs with bony knees
  const makeLeg = (xOff) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, 1.12, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.048, 0.56, 10), ragMat);
    thigh.position.y = -0.28;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
    knee.position.set(0, -0.56, 0.02);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.032, 0.58, 10), skinMat);
    shin.position.set(0, -0.84, -0.04);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.22), skinMat);
    foot.position.set(0, -1.1, 0.04);
    hip.add(thigh, knee, shin, foot);
    return hip;
  };
  const legL = makeLeg(-0.135);
  const legR = makeLeg(0.135);
  bodyGroup.add(legL, legR);

  // 2. Emaciated hunched torso + protruding ribs + spine vertebrae + blood-soaked rags
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.12, 0);
  torsoPivot.rotation.x = 0.22;
  bodyGroup.add(torsoPivot);

  const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.42, 12), skinMat);
  abdomen.scale.set(1.0, 1.0, 0.65);
  abdomen.position.y = 0.21;
  torsoPivot.add(abdomen);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.145, 0.44, 12), skinMat);
  chest.scale.set(1.05, 1.0, 0.72);
  chest.position.y = 0.6;
  torsoPivot.add(chest);

  // Protruding visible skeletal rib ridges across chest
  for (let r = 0; r < 5; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.155 - r * 0.01, 0.014, 6, 16, Math.PI * 1.15), skinMat);
    rib.position.set(0, 0.44 + r * 0.072, 0.015);
    rib.rotation.x = Math.PI / 2 + 0.12;
    rib.rotation.z = -Math.PI * 0.08;
    torsoPivot.add(rib);
  }

  // Knotted hunched spinal vertebrae along the back
  for (let v = 0; v < 7; v++) {
    const vert = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), skinMat);
    vert.position.set(0, 0.26 + v * 0.085, -0.115 - Math.sin((v / 6) * Math.PI) * 0.04);
    torsoPivot.add(vert);
  }

  // Torn bloodstained shroud rags draped over shoulders & waist
  const shroudTop = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.19, 0.46, 12, 1, true), ragMat);
  shroudTop.scale.set(1.05, 1, 0.78);
  shroudTop.position.y = 0.56;
  torsoPivot.add(shroudTop);

  for (let i = 0; i < 6; i++) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.72), i % 3 === 0 ? bloodWetMat : ragMat);
    const a = (i / 6) * Math.PI * 2;
    strip.position.set(Math.cos(a) * 0.15, 0.02, Math.sin(a) * 0.12);
    strip.rotation.y = a + 0.4;
    torsoPivot.add(strip);
  }

  // Dark blood smear spilling down sternum & throat
  const chestBlood = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), bloodWetMat);
  chestBlood.scale.set(0.85, 1.35, 0.35);
  chestBlood.position.set(0, 0.65, 0.135);
  torsoPivot.add(chestBlood);

  // 3. Unnaturally long gaunt arms with blood-caked skeletal claws
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.26, 0.75, 0.02);
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), skinMat);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.032, 0.54, 10), ragMat);
    upper.position.y = -0.27;
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), skinMat);
    elbow.position.y = -0.54;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.58, 10), skinMat);
    fore.position.set(0, -0.82, 0.06);
    fore.rotation.x = -0.22;
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.03), bloodWetMat);
    palm.position.set(0, -1.1, 0.11);
    palm.rotation.x = -0.35;
    shoulder.add(deltoid, upper, elbow, fore, palm);

    // 5 long skeletal bloody claws
    for (let f = -2; f <= 2; f++) {
      const finger = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.0025, 0.18 + (f === 0 ? 0.03 : 0), 5),
        f % 2 === 0 ? bloodWetMat : skinMat
      );
      finger.position.set(f * 0.017, -1.21, 0.145);
      finger.rotation.x = -0.42;
      finger.rotation.z = f * 0.11;
      shoulder.add(finger);
    }
    return shoulder;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  torsoPivot.add(armL, armR);

  // 4. NECK & ULTRA-REALISTIC HORROR HEAD (Detachable for Head Explosion!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.84, 0.06);
  torsoPivot.add(headPivot);

  // Exposed ruptured neck stump (remains visible after head explodes!)
  const neckStump = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.074, 0.18, 10), skinMat);
  neckStump.position.y = 0.06;
  const neckGoreCap = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.05, 10), bloodWetMat);
  neckGoreCap.position.y = 0.145;
  neckGoreCap.visible = false;
  headPivot.add(neckStump, neckGoreCap);

  // Detachable CONTINUOUSLY VERTEX-SCULPTED organic skull & facial horror group (NO stuck-on blocks/spheres!)
  const headMeshGroup = new THREE.Group();
  headMeshGroup.position.set(0, 0.14, 0);
  headPivot.add(headMeshGroup);

  const faceMat = textures.createMonsterFaceMaterial();
  // High-resolution sphere rotated so u=0.5 faces +Z directly!
  const skullGeo = new THREE.SphereGeometry(0.155, 48, 40);
  skullGeo.rotateY(-Math.PI / 2);

  // Mathematically sculpt continuous organic horror human skull anatomy into the vertices:
  const posAttr = skullGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);

    // 1. Elongated emaciated skull proportions (narrower jaw, slightly taller cranium)
    x *= 0.84;
    y *= 1.24;
    z *= 0.96;

    // Taper lower jaw inward gauntly
    if (y < 0) {
      const jawT = Math.min(1, -y / 0.19);
      x *= 1.0 - jawT * 0.28;
      z *= 1.0 - jawT * 0.12;
    }

    if (z > 0.01) {
      // 2. Prominent bony brow ridge smoothly extruded above eyes
      const browD = Math.exp(-Math.pow((y - 0.062) / 0.028, 2) - Math.pow(x / 0.095, 2));
      z += browD * 0.022;

      // 3. Deep smooth anatomical hollow eye sockets!
      const eyeL = Math.exp(-Math.pow((x + 0.048) / 0.032, 2) - Math.pow((y - 0.022) / 0.026, 2));
      const eyeR = Math.exp(-Math.pow((x - 0.048) / 0.032, 2) - Math.pow((y - 0.022) / 0.026, 2));
      z -= (eyeL + eyeR) * 0.044;

      // 4. Gaunt high protruding zygomatic cheekbones & sunken cheeks below them
      const zL = Math.exp(-Math.pow((x + 0.072) / 0.034, 2) - Math.pow((y + 0.018) / 0.024, 2));
      const zR = Math.exp(-Math.pow((x - 0.072) / 0.034, 2) - Math.pow((y + 0.018) / 0.024, 2));
      z += (zL + zR) * 0.018;
      x += (zR - zL) * 0.012;

      const hollowL = Math.exp(-Math.pow((x + 0.064) / 0.032, 2) - Math.pow((y + 0.068) / 0.036, 2));
      const hollowR = Math.exp(-Math.pow((x - 0.064) / 0.032, 2) - Math.pow((y + 0.068) / 0.036, 2));
      z -= (hollowL + hollowR) * 0.026;
      x -= (hollowR - hollowL) * 0.015;

      // 5. Gaunt skeletal nose bridge & recessed nostril cavity
      const noseBridge = Math.exp(-Math.pow(x / 0.016, 2) - Math.pow((y + 0.008) / 0.03, 2));
      z += noseBridge * 0.018;
      const nostril = Math.exp(-Math.pow(x / 0.018, 2) - Math.pow((y + 0.036) / 0.016, 2));
      z -= nostril * 0.026;

      // 6. Deeply recessed torn screaming mouth cavity carved smoothly into face!
      const mouth = Math.exp(-Math.pow(x / 0.048, 2) - Math.pow((y + 0.095) / 0.044, 2));
      z -= mouth * 0.068;
    }

    posAttr.setXYZ(i, x, y, z);
  }
  skullGeo.computeVertexNormals();

  const cranium = new THREE.Mesh(skullGeo, faceMat);
  cranium.position.set(0, 0.14, 0.01);
  headMeshGroup.add(cranium);

  // Deep recessed bloodshot wet dead eyes buried inside the sculpted sockets
  const makeEye = (x) => {
    const eg = new THREE.Group();
    eg.position.set(x, 0.162, 0.105);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 12), eyeballMat);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 8), pupilMat);
    pupil.position.z = 0.014;
    eg.add(ball, pupil);
    return eg;
  };
  headMeshGroup.add(makeEye(-0.048), makeEye(0.048));

  // Pitch-black throat abyss tucked INSIDE the carved mouth cavity
  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), cavityMat);
  mouthCavity.scale.set(0.95, 1.15, 0.65);
  mouthCavity.position.set(0, 0.042, 0.092);
  headMeshGroup.add(mouthCavity);

  // Irregular jagged stained upper teeth emerging realistically inside the shadowed upper mouth recess
  for (let i = -3; i <= 3; i++) {
    const a = (i / 3.4) * 0.95;
    const h = 0.021 + (Math.abs(i) % 2) * 0.01;
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.0062, h, 5), toothMat);
    tooth.rotation.x = Math.PI;
    tooth.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.09;
    tooth.position.set(Math.sin(a) * 0.044, 0.068, 0.075 + Math.cos(a) * 0.042);
    headMeshGroup.add(tooth);
  }

  // Articulated unhinged lower jaw & jagged lower teeth (organic sculpted chin, NO boxy jaw!)
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, 0.035, 0.052);
  headMeshGroup.add(jawGroup);

  const chinGeo = new THREE.SphereGeometry(0.066, 16, 12);
  chinGeo.scale(0.86, 0.68, 1.02);
  const jawBone = new THREE.Mesh(chinGeo, skinMat);
  jawBone.position.set(0, -0.048, 0.036);
  jawGroup.add(jawBone);

  for (let i = -3; i <= 3; i++) {
    const a = (i / 3.4) * 0.9;
    const h = 0.019 + ((Math.abs(i) + 1) % 2) * 0.01;
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.0058, h, 5), toothMat);
    tooth.position.set(Math.sin(a) * 0.04, -0.014, 0.026 + Math.cos(a) * 0.042);
    jawGroup.add(tooth);
  }

  // Organic curved matted dark wet hair tendrils draping naturally off the scalp (TubeGeometry, NO rectangular strips!)
  for (let h = 0; h < 22; h++) {
    const ang = (h / 22) * Math.PI * 2;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const isFront = sin > 0.25;
    const len = isFront ? 0.14 + (h % 3) * 0.04 : 0.24 + (h % 4) * 0.05;
    const pts = [
      new THREE.Vector3(cos * 0.06, 0.31, sin * 0.06),
      new THREE.Vector3(cos * 0.125, 0.27, sin * 0.13),
      new THREE.Vector3(cos * 0.138 + Math.sin(h) * 0.018, 0.27 - len * 0.55, sin * 0.142),
      new THREE.Vector3(cos * 0.132 + Math.cos(h * 2) * 0.022, 0.27 - len, sin * 0.135),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const strand = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.0048, 5, false), hairMat);
    headMeshGroup.add(strand);
  }

  // Enable shadow casting across the monster
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    root,
    bodyGroup,
    torsoPivot,
    headPivot,
    headMeshGroup,
    neckGoreCap,
    mouthCavity,
    jawGroup,
    legL,
    legR,
    armL,
    armR,
    faceLight,
    bloodWetMat,
    skinMat,
    toothMat,
  };
}

export class VeilleurEntity {
  constructor(scene, world, textures, audio, input) {
    this.scene = scene;
    this.world = world;
    this.textures = textures;
    this.audio = audio;
    this.input = input;

    this.state = 'DORMANT';
    this.active = false;
    this.pos = cellToWorld(7, 2);
    this.yaw = 0;
    this.speed = 0;

    // Navigation
    this.path = [];
    this.repathTimer = 0;
    this.patrolIndex = 0;
    this.waitTimer = 0;
    this.investigateTarget = null;
    this.targetLocker = null;
    this.lockerCheckTimer = 0;
    this.chaseLostTimer = 0;
    this.glimpseTimer = 0;
    this.aggression = 0;

    // Animation & audio timers
    this.walkPhase = 0;
    this.stepTimer = 0;
    this.breathTimer = 1.8;
    this.twitchTimer = 0.7;
    this.twitchAngleZ = 0.16;
    this.twitchAngleX = 0.08;
    this.jawOpen = 0;
    this.sightingCooldown = 0;

    const rig = buildRealisticMonsterRig(textures);
    Object.assign(this, rig);
    this.root.position.copy(this.pos);
    this.scene.add(this.root);
    this.root.visible = false;
  }

  reset(dormant = true) {
    this.pos.copy(cellToWorld(7, 2));
    this.root.position.copy(this.pos);
    this.state = dormant ? 'DORMANT' : 'PATROL';
    this.active = !dormant;
    this.root.visible = !dormant;
    this.headMeshGroup.visible = true;
    this.neckGoreCap.visible = false;
    this.path = [];
    this.investigateTarget = null;
    this.targetLocker = null;
    this.chaseLostTimer = 0;
    this.waitTimer = 0;
    this.faceLight.intensity = 0;
  }

  triggerHallwayGlimpse(pos, lookAtPos, duration = 1.65) {
    this.pos.copy(pos);
    this.root.position.copy(pos);
    this.yaw = Math.atan2(lookAtPos.x - pos.x, lookAtPos.z - pos.z);
    this.root.rotation.y = this.yaw;
    this.state = 'GLIMPSE';
    this.active = true;
    this.root.visible = true;
    this.glimpseTimer = duration;
    this.faceLight.intensity = 1.2;
  }

  activatePatrol(spawnPos = null, aggression = 0.35) {
    if (spawnPos) {
      this.pos.copy(spawnPos);
      this.root.position.copy(spawnPos);
    }
    this.aggression = Math.max(this.aggression, aggression);
    this.active = true;
    this.root.visible = true;
    this.state = 'PATROL';
    this.path = [];
    this.faceLight.intensity = 0.45;
  }

  alertToPosition(worldPos, urgent = false) {
    if (!this.active || this.state === 'GRAB' || this.state === 'GLIMPSE') return;
    if (this.state === 'CHASE' && !urgent) return;
    this.investigateTarget = worldPos.clone();
    this.state = 'INVESTIGATE';
    this.path = this.world.findGridPath(this.pos, this.investigateTarget);
    this.repathTimer = 0.6;
    if (urgent) {
      this.aggression = Math.min(1, this.aggression + 0.25);
    }
  }

  _followPath(dt, moveSpeed) {
    if (this.path.length === 0) return false;
    const target = this.path[0];
    const dx = target.x - this.pos.x;
    const dz = target.z - this.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.35) {
      this.path.shift();
      return this.path.length > 0;
    }

    const dirX = dx / dist;
    const dirZ = dz / dist;

    const targetYaw = Math.atan2(dirX, dirZ);
    let diff = targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 7.5);

    this.pos.x += dirX * moveSpeed * dt;
    this.pos.z += dirZ * moveSpeed * dt;
    this.speed = moveSpeed;

    for (const d of this.world.doors) {
      if (!d.open && !d.locked && this.pos.distanceTo(d.pos) < 1.35) {
        d.open = true;
        this.audio.playDoorCreak(d.pos, true);
      }
    }
    return true;
  }

  update(dt, time, player) {
    if (!this.active) return { terror: 0, caught: false, distance: 99 };

    this.sightingCooldown = Math.max(0, this.sightingCooldown - dt);

    const playerPos = player.pos;
    const distToPlayer = Math.hypot(this.pos.x - playerPos.x, this.pos.z - playerPos.z);

    const hasLOS = distToPlayer < 22 && this.world.hasLineOfSight(this.pos, playerPos);

    const toEntity = new THREE.Vector3(this.pos.x - playerPos.x, 0, this.pos.z - playerPos.z).normalize();
    const playerFwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const lookDot = toEntity.dot(playerFwd);
    const playerSeesEntity = hasLOS && lookDot > 0.62 && (player.flashlightOn || distToPlayer < 7.5);

    const detectRange = player.hiding
      ? (player.flashlightOn ? 9.0 : (player.holdingBreath ? 0.0 : 2.2))
      : player.flashlightOn
        ? 14.5 + this.aggression * 3.5
        : player.crouching
          ? 4.2 + this.aggression * 1.5
          : 7.2 + this.aggression * 2.5;

    let caught = false;

    if (this.state === 'GLIMPSE') {
      this.speed = 0;
      this.glimpseTimer -= dt;
      if (playerSeesEntity && this.sightingCooldown <= 0) {
        this.audio.playSightingStinger();
        this.input.pulseThud(0.8);
        this.sightingCooldown = 8;
        this.glimpseTimer = Math.min(this.glimpseTimer, 0.42);
      }
      if (this.glimpseTimer <= 0) {
        this.pos.copy(cellToWorld(6, 1));
        this.root.position.copy(this.pos);
        this.state = 'PATROL';
        this.path = [];
        this.faceLight.intensity = 0.45;
      }
    } else if (this.state === 'PATROL') {
      const patrolSpeed = 1.78 + this.aggression * 0.58;
      if (this.waitTimer > 0) {
        this.waitTimer -= dt;
        this.speed = 0;
      } else if (!this._followPath(dt, patrolSpeed)) {
        this.patrolIndex = (this.patrolIndex + 1 + Math.floor(Math.random() * 3)) % PATROL_CELLS.length;
        const [wx, wz] = PATROL_CELLS[this.patrolIndex];
        this.path = this.world.findGridPath(this.pos, cellToWorld(wx, wz));
        this.waitTimer = 1.1 + Math.random() * 1.6;
      }

      if (hasLOS && distToPlayer < detectRange) {
        this._enterChase(player);
      }
    } else if (this.state === 'INVESTIGATE') {
      const invSpeed = 2.5 + this.aggression * 0.55;
      this.repathTimer -= dt;
      if (this.repathTimer <= 0 && this.investigateTarget) {
        this.repathTimer = 0.8;
        this.path = this.world.findGridPath(this.pos, this.investigateTarget);
      }

      const moving = this._followPath(dt, invSpeed);
      if (!moving) {
        if (player.hiding && player.currentLocker && this.pos.distanceTo(player.currentLocker.exitPos) < 4.5) {
          this.targetLocker = player.currentLocker;
          this.state = 'LOCKER_STALK';
          this.lockerCheckTimer = 3.8;
          this.path = this.world.findGridPath(this.pos, this.targetLocker.exitPos);
        } else {
          this.waitTimer = 1.5;
          this.state = 'PATROL';
        }
      }

      if (hasLOS && distToPlayer < detectRange) {
        this._enterChase(player);
      }
    } else if (this.state === 'LOCKER_STALK') {
      const lk = this.targetLocker;
      if (!lk || !player.hiding) {
        this.state = 'PATROL';
      } else {
        const distToFront = Math.hypot(this.pos.x - lk.exitPos.x, this.pos.z - lk.exitPos.z);
        if (distToFront > 0.45) {
          this._followPath(dt, 2.15);
        } else {
          this.speed = 0;
          const faceYaw = Math.atan2(lk.pos.x - this.pos.x, lk.pos.z - this.pos.z);
          this.yaw += (faceYaw - this.yaw) * Math.min(1, dt * 6);
          this.lockerCheckTimer -= dt;

          if (player.flashlightOn || (!player.holdingBreath && this.lockerCheckTimer < 2.9)) {
            this.state = 'GRAB';
            caught = true;
          } else if (this.lockerCheckTimer <= 0) {
            this.audio.playEntityBreath(this.pos, true);
            this.targetLocker = null;
            this.state = 'PATROL';
            const awayCell = PATROL_CELLS[Math.floor(Math.random() * PATROL_CELLS.length)];
            this.path = this.world.findGridPath(this.pos, cellToWorld(awayCell[0], awayCell[1]));
          }
        }
      }
    } else if (this.state === 'CHASE') {
      const chaseSpeed = 3.9 + this.aggression * 0.54;
      this.faceLight.intensity = 1.6;

      if (player.hiding && (!hasLOS || distToPlayer > 5.2)) {
        this.investigateTarget = player.currentLocker.exitPos.clone();
        this.state = 'INVESTIGATE';
        this.path = this.world.findGridPath(this.pos, this.investigateTarget);
      } else if (player.hiding && hasLOS && distToPlayer <= 5.2) {
        this.path = [player.currentLocker.exitPos.clone()];
        this._followPath(dt, chaseSpeed);
        if (distToPlayer < 1.55) {
          this.state = 'GRAB';
          caught = true;
        }
      } else {
        this.repathTimer -= dt;
        if (hasLOS) {
          this.chaseLostTimer = 0;
          this.investigateTarget = playerPos.clone();
          if (this.repathTimer <= 0) {
            this.repathTimer = 0.35;
            this.path = this.world.findGridPath(this.pos, playerPos);
          }
        } else {
          this.chaseLostTimer += dt;
          if (this.chaseLostTimer > 5.2) {
            this.state = 'INVESTIGATE';
            this.faceLight.intensity = 0.45;
          }
        }

        if (hasLOS && distToPlayer < 3.4) {
          const dx = playerPos.x - this.pos.x;
          const dz = playerPos.z - this.pos.z;
          const d = Math.max(0.01, distToPlayer);
          this.pos.x += (dx / d) * chaseSpeed * dt;
          this.pos.z += (dz / d) * chaseSpeed * dt;
          this.yaw = Math.atan2(dx, dz);
          this.speed = chaseSpeed;
        } else {
          this._followPath(dt, chaseSpeed);
        }

        if (distToPlayer < 1.18) {
          this.state = 'GRAB';
          caught = true;
        }
      }
    }

    if (playerSeesEntity && this.sightingCooldown <= 0 && this.state !== 'GRAB' && distToPlayer < 16) {
      this.audio.playSightingStinger();
      this.input.pulseThud(0.65);
      this.sightingCooldown = 14;
    }

    this._animateBody(dt, time, distToPlayer);
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;

    let terror = 0;
    if (distToPlayer < 16) {
      terror = Math.pow(1 - distToPlayer / 16, 1.35);
    }
    if (this.state === 'CHASE') terror = Math.max(terror, 0.82);
    if (this.state === 'LOCKER_STALK') terror = Math.max(terror, 0.88);
    if (playerSeesEntity && distToPlayer < 14) terror = Math.min(1, terror + 0.3);

    return { terror, caught, distance: distToPlayer, seesPlayer: this.state === 'CHASE' };
  }

  _enterChase(player) {
    if (this.state !== 'CHASE') {
      this.audio.playSightingStinger();
      this.input.pulseThud(0.85);
    }
    this.state = 'CHASE';
    this.chaseLostTimer = 0;
    this.investigateTarget = player.pos.clone();
    this.path = this.world.findGridPath(this.pos, player.pos);
    this.repathTimer = 0.25;
  }

  _animateBody(dt, time, distToPlayer) {
    const isChasing = this.state === 'CHASE' || this.state === 'GRAB';

    if (this.speed > 0.1) {
      const rate = isChasing ? 10.8 : 4.7;
      this.walkPhase += dt * rate;
      const swing = Math.sin(this.walkPhase);

      this.legL.rotation.x = swing * 0.56;
      this.legR.rotation.x = -swing * 0.42;
      this.armL.rotation.x = -swing * 0.44 - (isChasing ? 0.92 : 0.16);
      this.armR.rotation.x = swing * 0.44 - (isChasing ? 0.98 : 0.16);
      this.bodyGroup.position.y = Math.abs(Math.cos(this.walkPhase)) * 0.08;
      this.torsoPivot.rotation.z = Math.sin(this.walkPhase) * 0.085;

      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = isChasing ? 0.29 : 0.65;
        if (distToPlayer < 26) {
          this.audio.playEntityStep(this.pos, isChasing);
          if (distToPlayer < 7) {
            this.input.pulseThud((1 - distToPlayer / 7) * 0.48);
          }
        }
      }
    } else {
      this.legL.rotation.x *= 0.88;
      this.legR.rotation.x *= 0.88;
      this.armL.rotation.x = -0.1 + Math.sin(time * 1.5) * 0.06;
      this.armR.rotation.x = -0.1 - Math.sin(time * 1.5) * 0.06;
      this.bodyGroup.position.y = Math.sin(time * 2.1) * 0.03;
    }

    // Violent erratic Jacob's Ladder neck twitches!
    this.twitchTimer -= dt;
    if (this.twitchTimer <= 0) {
      this.twitchTimer = isChasing ? (0.07 + Math.random() * 0.13) : (0.45 + Math.random() * 1.4);
      this.twitchAngleZ = (Math.random() - 0.5) * (isChasing ? 0.78 : 0.52);
      this.twitchAngleX = (Math.random() - 0.5) * 0.3;
    }
    this.headPivot.rotation.z += (this.twitchAngleZ - this.headPivot.rotation.z) * Math.min(1, dt * 19);
    this.headPivot.rotation.x += (this.twitchAngleX - this.headPivot.rotation.x) * Math.min(1, dt * 19);

    // Unhinged jaw rotation & wide screaming mouth cavity
    const targetJaw = isChasing ? 1.0 : (this.state === 'LOCKER_STALK' ? 0.48 : 0.14);
    this.jawOpen += (targetJaw - this.jawOpen) * Math.min(1, dt * 9);
    this.jawGroup.rotation.x = this.jawOpen * 0.68;
    this.jawGroup.position.y = 0.01 - this.jawOpen * 0.035;
    this.mouthCavity.scale.y = 0.75 + this.jawOpen * 1.55;

    this.breathTimer -= dt;
    if (this.breathTimer <= 0) {
      this.breathTimer = isChasing ? 1.1 : (2.2 + Math.random() * 1.5);
      if (distToPlayer < 21) {
        this.audio.playEntityBreath(this.pos, distToPlayer < 5.5);
      }
    }
  }
}
