import * as THREE from 'three';

/**
 * Live 3D Horror Main Menu Scene — Faithfully modeled after the user's reference image:
 * - Left & background: Damp olive-brown paneled abandoned corridor receding into pitch blackness
 * - Right foreground: Large close-up glowing vintage Edison bulb hanging from cord,
 *   with intricate incandescent coiled tungsten filament, warm amber halo, gentle pendulum sway
 * - Drifting warm golden dust motes & bokeh embers
 * - Rare eerie hallway silhouette apparition during brief electrical sputters
 */

export class MainMenuScene {
  constructor(textures, audio) {
    this.textures = textures;
    this.audio = audio;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030202);
    this.scene.fog = new THREE.FogExp2(0x030202, 0.19);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 35);
    this.camera.position.set(0.05, 1.48, 0.25);
    this.camera.lookAt(-0.18, 1.38, -5.5);

    this.time = 0;
    this.flickerTimer = 2.6;
    this.flickerDip = 0;
    this.apparitionTimer = 11.5;
    this.apparitionActive = 0;

    this._buildCorridor();
    this._buildEdisonBulb();
    this._buildDustMotes();
    this._buildHallwayApparition();
  }

  _buildCorridor() {
    const panelMat = this.textures.getMaterial('panelWall', 4, 1);
    const floorMat = this.textures.getMaterial('floorConcrete', 2, 6);
    const ceilMat = this.textures.getMaterial('ceilingDirty', 2, 6);
    const trimMat = this.textures.getMaterial('darkWood', 2, 1);
    const rustMat = this.textures.getMaterial('rustedMetal', 1, 1);

    // Floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 22), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(-0.2, 0, -9);
    this.scene.add(floor);

    // Ceiling
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 22), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(-0.2, 3.05, -9);
    this.scene.add(ceil);

    // Left paneled corridor wall (angled subtly just like the reference image!)
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.1), panelMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-1.75, 1.55, -9);
    this.scene.add(leftWall);

    // Right wall (deeper in shadow behind bulb)
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.1), panelMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(2.3, 1.55, -9);
    this.scene.add(rightWall);

    // Vertical wall pilasters & doorways along the left corridor wall for deep realistic shadows
    for (let z = -1.2; z >= -15; z -= 2.15) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.05, 0.22), trimMat);
      pilaster.position.set(-1.68, 1.52, z);
      this.scene.add(pilaster);
    }

    // Left baseboard & crown molding
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 20), trimMat);
    baseboard.position.set(-1.7, 0.11, -9);
    this.scene.add(baseboard);

    // Low rusted bench / radiator clutter sitting in shadow along left corridor (matches reference shadow mass!)
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 1.85), trimMat);
    bench.position.set(-1.35, 0.28, -4.6);
    this.scene.add(bench);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 18, 10), rustMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(-1.52, 2.82, -8);
    this.scene.add(pipe);

    // Subtle dark wet blood pool & handprint in the shadowed left hallway for oppressive dread
    const menuBloodPool = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      this.textures.createBloodPoolMaterial(7)
    );
    menuBloodPool.rotation.x = -Math.PI / 2;
    menuBloodPool.position.set(-0.65, 0.008, -5.2);
    this.scene.add(menuBloodPool);

    const menuHand = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, 0.65),
      this.textures.createBloodHandprintMaterial(2)
    );
    menuHand.rotation.y = Math.PI / 2;
    menuHand.position.set(-1.72, 1.44, -3.5);
    this.scene.add(menuHand);

    // Far dark recessed doorframe
    const farFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.05, 0.4), trimMat);
    farFrameL.position.set(-1.3, 1.52, -9.8);
    this.scene.add(farFrameL);
    const farFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.05, 0.4), trimMat);
    farFrameR.position.set(0.95, 1.52, -9.8);
    this.scene.add(farFrameR);

    // Subtle ultra-dim damp ambient so deep shadows stay pitch black
    const amb = new THREE.AmbientLight(0x1f1810, 0.28);
    this.scene.add(amb);
  }

  _buildEdisonBulb() {
    // Pivot hangs from upper-right foreground so bulb sits prominently on the right third of the screen
    this.bulbPivot = new THREE.Group();
    this.bulbPivot.position.set(0.68, 2.65, -1.72);
    this.scene.add(this.bulbPivot);

    // Braided hanging cord
    const cordMat = new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.92 });
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.72, 10), cordMat);
    cord.position.y = -0.36;
    this.bulbPivot.add(cord);

    // Vintage tarnished brass lamp socket cap
    const socketMat = new THREE.MeshStandardMaterial({
      color: 0x3b2d1d,
      roughness: 0.55,
      metalness: 0.78,
    });
    const socketTop = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.115, 0.14, 24), socketMat);
    socketTop.position.y = -0.74;
    this.bulbPivot.add(socketTop);

    const socketRim = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.11, 0.06, 24), socketMat);
    socketRim.position.y = -0.83;
    this.bulbPivot.add(socketRim);

    // Sculpted pear-shaped vintage ST64 Edison glass envelope (high-res smooth LatheGeometry)
    const profile = [
      new THREE.Vector2(0.001, -0.585),
      new THREE.Vector2(0.048, -0.58),
      new THREE.Vector2(0.105, -0.562),
      new THREE.Vector2(0.158, -0.525),
      new THREE.Vector2(0.198, -0.472),
      new THREE.Vector2(0.222, -0.405),
      new THREE.Vector2(0.23, -0.335),
      new THREE.Vector2(0.218, -0.265),
      new THREE.Vector2(0.192, -0.195),
      new THREE.Vector2(0.16, -0.13),
      new THREE.Vector2(0.134, -0.068),
      new THREE.Vector2(0.118, -0.02),
      new THREE.Vector2(0.11, 0.0),
    ];
    const bulbGeo = new THREE.LatheGeometry(profile, 48);
    this.glassMat = new THREE.MeshStandardMaterial({
      color: 0x5c3010,
      emissive: 0x6b2805,
      emissiveIntensity: 0.26,
      roughness: 0.12,
      metalness: 0.12,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bulbGlass = new THREE.Mesh(bulbGeo, this.glassMat);
    bulbGlass.position.y = -0.85;
    this.bulbPivot.add(bulbGlass);

    // Subtle outer smoky-amber Fresnel rim outline matching real incandescent glass
    const rimGlassMat = new THREE.MeshBasicMaterial({
      color: 0xd9731e,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const bulbRim = new THREE.Mesh(bulbGeo, rimGlassMat);
    bulbRim.position.y = -0.85;
    bulbRim.scale.setScalar(1.015);
    this.bulbPivot.add(bulbRim);

    // Central glass stem pillar inside the bulb
    const stemMat = new THREE.MeshBasicMaterial({
      color: 0xd98736,
      transparent: true,
      opacity: 0.28,
    });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.022, 0.36, 12), stemMat);
    stem.position.y = -1.06;
    this.bulbPivot.add(stem);

    // Intricate incandescent coiled tungsten filament loops (iconic fiery amber glow from reference!)
    this.filamentMat = new THREE.MeshBasicMaterial({
      color: 0xffe094,
    });
    this.filamentGroup = new THREE.Group();
    this.filamentGroup.position.y = -1.17;
    this.bulbPivot.add(this.filamentGroup);

    const loopCount = 9;
    for (let i = 0; i < loopCount; i++) {
      const angle = (i / loopCount) * Math.PI * 2;
      const pts = [];
      const steps = 32;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const a = angle + t * Math.PI * 1.6;
        const radius = 0.032 + Math.sin(t * Math.PI) * 0.072 + Math.sin(t * Math.PI * 6 + i) * 0.009;
        const y = 0.16 - t * 0.31 + Math.cos(t * Math.PI * 4 + i) * 0.015;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 40, 0.0038, 6, false);
      const wire = new THREE.Mesh(tubeGeo, this.filamentMat);
      this.filamentGroup.add(wire);
    }

    // Layered volumetric warm amber glow sprites centered on the filament
    const coreTex = this.textures.createGlowSpriteTexture(
      'rgba(255, 224, 145, 0.92)',
      'rgba(245, 118, 22, 0.48)'
    );
    this.coreGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: coreTex,
        color: 0xff9d2e,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.coreGlow.position.set(0, -1.19, 0);
    this.coreGlow.scale.set(0.62, 0.72, 1);
    this.bulbPivot.add(this.coreGlow);

    this.outerHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: coreTex,
        color: 0xcc580c,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.outerHalo.position.set(0, -1.19, 0.02);
    this.outerHalo.scale.set(1.85, 1.95, 1);
    this.bulbPivot.add(this.outerHalo);

    // Primary warm tungsten point light illuminating the left paneled corridor & dust
    this.bulbLight = new THREE.PointLight(0xff8e2b, 14.5, 16, 1.5);
    this.bulbLight.position.set(0, -1.2, 0.08);
    this.bulbPivot.add(this.bulbLight);

    // Warm corridor chiaroscuro bounce illuminating the left weathered olive-brown panels just like the reference image
    this.corridorLight = new THREE.PointLight(0xc98234, 9.2, 13.5, 1.55);
    this.corridorLight.position.set(-0.35, 1.52, -3.1);
    this.scene.add(this.corridorLight);
  }

  _buildDustMotes() {
    const count = 240;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.45) * 4.4;
      positions[i * 3 + 1] = 0.25 + Math.random() * 2.55;
      positions[i * 3 + 2] = -0.4 - Math.random() * 7.8;
      speeds[i] = 0.2 + Math.random() * 0.75;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustSpeeds = speeds;

    const dustTex = this.textures.createDustParticleTexture();
    this.dustMat = new THREE.PointsMaterial({
      map: dustTex,
      color: 0xffc67c,
      size: 0.048,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.dustPoints = new THREE.Points(geo, this.dustMat);
    this.scene.add(this.dustPoints);
  }

  _buildHallwayApparition() {
    // Tall shadowy uncanny figure deep in the black hallway — only flickers visible rarely!
    const g = new THREE.Group();
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x0b0a09,
      roughness: 0.9,
    });
    const paleMat = new THREE.MeshStandardMaterial({
      color: 0x72695b,
      roughness: 0.7,
    });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 1.25, 10), darkMat);
    torso.position.y = 1.45;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), paleMat);
    head.scale.set(0.86, 1.25, 0.9);
    head.position.set(0.03, 2.24, 0.04);
    head.rotation.z = 0.24; // Uncanny crooked neck tilt
    g.add(head);

    // Hollow black eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x020202 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
    eyeL.position.set(-0.01, 2.26, 0.145);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.075;
    g.add(eyeL, eyeR);

    // Elongated dangling arms
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.025, 1.15, 8), darkMat);
    armL.position.set(-0.24, 1.38, 0);
    armL.rotation.z = 0.08;
    const armR = armL.clone();
    armR.position.x = 0.25;
    armR.rotation.z = -0.1;
    g.add(armL, armR);

    g.position.set(-0.35, 0, -7.8);
    g.visible = false;
    this.apparition = g;
    this.scene.add(g);

    // Faint rim light only active during the split-second apparition flicker
    this.apparitionLight = new THREE.PointLight(0xa38e72, 0, 5);
    this.apparitionLight.position.set(-0.35, 2.1, -6.9);
    this.scene.add(this.apparitionLight);
  }

  resize(width, height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    this.time += dt;

    // Gentle authentic pendulum draft sway on the hanging Edison bulb
    const swayZ = Math.sin(this.time * 0.72) * 0.038 + Math.sin(this.time * 1.65) * 0.008;
    const swayX = Math.cos(this.time * 0.53) * 0.018;
    this.bulbPivot.rotation.z = swayZ;
    this.bulbPivot.rotation.x = swayX;

    // Ultra-subtle breathing handheld camera sway
    this.camera.position.x = 0.05 + Math.sin(this.time * 0.34) * 0.025;
    this.camera.position.y = 1.48 + Math.sin(this.time * 0.62) * 0.014;
    this.camera.lookAt(-0.18 + Math.sin(this.time * 0.25) * 0.04, 1.38, -5.5);

    // Organic filament voltage hum & occasional unsettling electrical sputter
    this.flickerTimer -= dt;
    if (this.flickerTimer <= 0) {
      this.flickerDip = 0.18 + Math.random() * 0.24;
      this.flickerTimer = 2.4 + Math.random() * 5.8;
      if (this.audio) this.audio.playBulbBuzzSpike();
    }
    if (this.flickerDip > 0) {
      this.flickerDip -= dt;
    }

    const buzzWave =
      1.0 +
      Math.sin(this.time * 43.0) * 0.02 +
      Math.sin(this.time * 11.7) * 0.03;
    const sputter =
      this.flickerDip > 0
        ? 0.24 + Math.random() * 0.65
        : 1.0;

    const power = buzzWave * sputter;
    this.bulbLight.intensity = 15.5 * power;
    this.corridorLight.intensity = 9.5 * power;
    this.coreGlow.material.opacity = 0.72 * power;
    this.outerHalo.material.opacity = 0.34 * power;
    this.glassMat.emissiveIntensity = 0.26 * power;
    this.filamentMat.color.setRGB(1.0 * power, 0.86 * power, 0.56 * power);

    // Rare skin-crawling hallway silhouette flicker
    this.apparitionTimer -= dt;
    if (this.apparitionTimer <= 0) {
      this.apparitionActive = 0.42;
      this.apparitionTimer = 14 + Math.random() * 14;
      this.flickerDip = 0.42;
      if (this.audio) this.audio.playBulbBuzzSpike();
    }
    if (this.apparitionActive > 0) {
      this.apparitionActive -= dt;
      const flash = Math.random() > 0.35;
      this.apparition.visible = flash;
      this.apparitionLight.intensity = flash ? 1.35 : 0;
    } else {
      this.apparition.visible = false;
      this.apparitionLight.intensity = 0;
    }

    // Drift dust motes softly through the warm cone of air
    const posAttr = this.dustPoints.geometry.getAttribute('position');
    const arr = posAttr.array;
    for (let i = 0; i < this.dustSpeeds.length; i++) {
      const idx = i * 3;
      const spd = this.dustSpeeds[i];
      arr[idx] += Math.sin(this.time * 0.5 + i) * 0.04 * dt * spd;
      arr[idx + 1] += 0.045 * dt * spd;
      if (arr[idx + 1] > 2.85) {
        arr[idx + 1] = 0.2;
      }
    }
    posAttr.needsUpdate = true;

    return {
      aberration: this.flickerDip > 0 ? 0.0055 : 0.0022,
      terror: this.apparitionActive > 0 ? 0.35 : 0.04,
      glitch: this.apparitionActive > 0 ? 0.3 : 0,
    };
  }
}
