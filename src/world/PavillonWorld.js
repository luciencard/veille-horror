import * as THREE from 'three';

/**
 * Pavillon 04 — Handcrafted 3D Subterranean Psychiatric Wing.
 * Interconnected multi-loop floorplan with realistic architecture, doors,
 * louvered hiding lockers, props, flickering practical lighting,
 * environmental horror mutations, and collision + grid pathfinding.
 */

export const CELL = 2.6;
export const WALL_H = 3.2;

// 15 cols (x: 0..14) x 13 rows (z: 0..12)
export const MAP_GRID = [
  '###############', // 0
  '#II#SSSSSSS#MM#', // 1
  '#IIDSS#.#SSDMM#', // 2  Wait -> let's match exact corridor alignment!
  '##D####.####MM#', // 3
  '#II.......DMMM#', // 4
  '#II####.#######', // 5
  '#######.##FFFF#', // 6
  '#GGG###.DFFFFF#', // 7
  '#GGGD...##FFFF#', // 8
  '#GGG###.#######', // 9
  '#######.#######', // 10
  '#######X#######', // 11
  '###############', // 12
];

// Clean exact 15-char rows (note row 2: col 5 & 6 are #, col 7 is ., col 8 & 9 are #)
MAP_GRID[2] = '#IIDS##.##SDMM#';

export function cellToWorld(cx, cz) {
  return new THREE.Vector3((cx + 0.5) * CELL, 0, (cz + 0.5) * CELL);
}

export function worldToCell(x, z) {
  return {
    cx: Math.floor(x / CELL),
    cz: Math.floor(z / CELL),
  };
}

export class PavillonWorld {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;

    this.colliders = [];      // Static AABB boxes { minX, maxX, minZ, maxZ, id? }
    this.interactables = [];  // Raycast targets { id, type, mesh, object3D, data }
    this.doors = [];          // Hinged doors
    this.lockers = [];        // Hiding lockers
    this.practicalLights = []; // Hanging bulbs, fluorescents, emergency lamps
    this.dripPoints = [];     // 3D water drip locations

    // Key dynamic world references for horror events
    this.wheelchair = null;
    this.morgueDrawer04 = null;
    this.morgueDrawerOpen = 0;
    this.morgueDrawerTriggered = false;
    this.fuseIndicators = [];
    this.exitLight = null;
    this.exitDoorMesh = null;
    this.infirmaryLight = null;
    this.isoBulb = null;
    this.musicBoxPos = cellToWorld(1.5, 1.5);
    this.breakerPos = null;
    this.emergencyMode = false;
    this.powerRestored = false;

    // Static dust motes throughout wing
    this.dustPoints = null;

    this._buildGeometry();
    this._buildDoors();
    this._buildLockers();
    this._buildPropsAndPickups();
    this._buildLighting();
    this._buildAmbientDust();
  }

  isWalkableCell(cx, cz) {
    if (cz < 0 || cz >= MAP_GRID.length) return false;
    if (cx < 0 || cx >= MAP_GRID[0].length) return false;
    const ch = MAP_GRID[cz][cx];
    return ch !== '#' && ch !== 'X';
  }

  getRoomType(cx, cz) {
    if (cz < 0 || cz >= MAP_GRID.length || cx < 0 || cx >= MAP_GRID[0].length) return '#';
    return MAP_GRID[cz][cx];
  }

  _addStaticBox(x, y, z, w, h, d, mat, addCollider = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.scene.add(mesh);
    if (addCollider) {
      this.colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return mesh;
  }

  _buildGeometry() {
    const plasterMat = this.textures.getMaterial('plasterWall', 1, 1);
    const panelMat = this.textures.getMaterial('panelWall', 1, 1);
    const infirmaryMat = this.textures.getMaterial('infirmaryTile', 1, 1);
    const morgueMat = this.textures.getMaterial('morgueTile', 1, 1);
    const floorMat = this.textures.getMaterial('floorConcrete', 1, 1);
    const ceilMat = this.textures.getMaterial('ceilingDirty', 1, 1);
    const trimMat = this.textures.getMaterial('darkWood', 1, 1);
    const rustMat = this.textures.getMaterial('rustedMetal', 1, 1);

    const rows = MAP_GRID.length;
    const cols = MAP_GRID[0].length;

    const floorGeo = new THREE.PlaneGeometry(CELL, CELL);
    const wallGeo = new THREE.PlaneGeometry(CELL, WALL_H);

    // Helper to pick appropriate wall material for a walkable room cell
    const wallMatFor = (ch) => {
      if (ch === 'F') return infirmaryMat;
      if (ch === 'M') return morgueMat;
      if (ch === '.' || ch === 'G') return panelMat;
      return plasterMat;
    };

    for (let z = 0; z < rows; z++) {
      for (let x = 0; x < cols; x++) {
        const ch = MAP_GRID[z][x];
        const wx = (x + 0.5) * CELL;
        const wz = (z + 0.5) * CELL;

        if (ch === '#') {
          // Register solid cell collider
          this.colliders.push({
            minX: x * CELL,
            maxX: (x + 1) * CELL,
            minZ: z * CELL,
            maxZ: (z + 1) * CELL,
          });
          continue;
        }

        if (ch === 'X') {
          // Solid cell behind the heavy exit bulkhead
          this.colliders.push({
            minX: x * CELL,
            maxX: (x + 1) * CELL,
            minZ: z * CELL,
            maxZ: (z + 1) * CELL,
          });
          continue;
        }

        // Floor & Ceiling tile
        const fMesh = new THREE.Mesh(floorGeo, floorMat);
        fMesh.rotation.x = -Math.PI / 2;
        fMesh.position.set(wx, 0, wz);
        fMesh.receiveShadow = true;
        this.scene.add(fMesh);

        const cMesh = new THREE.Mesh(floorGeo, ceilMat);
        cMesh.rotation.x = Math.PI / 2;
        cMesh.position.set(wx, WALL_H, wz);
        this.scene.add(cMesh);

        const wMat = wallMatFor(ch);

        // Build interior wall faces wherever an adjacent cell is solid '#' or 'X'
        const dirs = [
          { dx: 0, dz: -1, rotY: 0, ox: 0, oz: -CELL / 2 },
          { dx: 0, dz: 1, rotY: Math.PI, ox: 0, oz: CELL / 2 },
          { dx: -1, dz: 0, rotY: Math.PI / 2, ox: -CELL / 2, oz: 0 },
          { dx: 1, dz: 0, rotY: -Math.PI / 2, ox: CELL / 2, oz: 0 },
        ];

        for (const d of dirs) {
          const nch = this.getRoomType(x + d.dx, z + d.dz);
          if (nch === '#' || nch === 'X') {
            const wall = new THREE.Mesh(wallGeo, wMat);
            wall.position.set(wx + d.ox, WALL_H / 2, wz + d.oz);
            wall.rotation.y = d.rotY;
            wall.receiveShadow = true;
            this.scene.add(wall);

            // Baseboard molding for architectural realism
            const bb = new THREE.Mesh(new THREE.BoxGeometry(CELL, 0.16, 0.05), trimMat);
            bb.position.set(wx + d.ox - d.dx * 0.025, 0.08, wz + d.oz - d.dz * 0.025);
            bb.rotation.y = d.rotY;
            this.scene.add(bb);
          }
        }

        // Overhead ceiling pipes along main corridor & service tunnel
        if (ch === '.' || ch === 'S') {
          const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, CELL, 8), rustMat);
          if (ch === '.') {
            pipe.rotation.x = Math.PI / 2;
            pipe.position.set(wx - 0.85, WALL_H - 0.16, wz);
          } else {
            pipe.rotation.z = Math.PI / 2;
            pipe.position.set(wx, WALL_H - 0.18, wz - 0.85);
          }
          this.scene.add(pipe);
        }
      }
    }

    // Main corridor vertical wall pilasters for dramatic flashlight shadow relief
    for (let rz = 3; rz <= 10; rz++) {
      const wz = rz * CELL;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.14, WALL_H, 0.18), trimMat);
      pL.position.set(7 * CELL + 0.06, WALL_H / 2, wz);
      const pR = pL.clone();
      pR.position.x = 8 * CELL - 0.06;
      this.scene.add(pL, pR);
    }

    // Build Heavy Steel Exit Bulkhead at South face of (7, 10)
    this._buildExitBulkhead(rustMat);

    // Subtle storytelling wall decals, realistic wet blood & crooked portraits
    this._buildWallStorytelling(trimMat);
    this._buildRealisticBlood();
    this._buildAct2StorySetpieces();
  }

  _buildAct2StorySetpieces() {
    const steelMat = this.textures.getMaterial('morgueSteel', 1, 1);
    const rustMat = this.textures.getMaterial('rustedMetal', 1, 1);
    const woodMat = this.textures.getMaterial('darkWood', 1, 1);
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xc8bba4, roughness: 0.58 });
    const tornCoatMat = new THREE.MeshStandardMaterial({ color: 0x9e9588, roughness: 0.92 });
    const bloodWetMat = new THREE.MeshStandardMaterial({
      color: 0x520303,
      emissive: 0x1a0101,
      emissiveIntensity: 0.35,
      roughness: 0.12,
    });

    // 1. DR. LAURENT VASSEUR'S BLOODY SKELETON right outside Guard Room corridor (5.8, 8.0)!
    const skelGrp = new THREE.Group();
    skelGrp.position.set(5.85 * CELL, 0.02, 8.15 * CELL);
    skelGrp.rotation.y = 0.6;
    const skelPool = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), this.textures.createBloodPoolMaterial(11));
    skelPool.rotation.x = -Math.PI / 2;
    const coatRags = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 1.05), tornCoatMat);
    coatRags.position.y = 0.03;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), boneMat);
    skull.scale.set(0.88, 1.0, 1.15);
    skull.position.set(0.08, 0.11, -0.62);
    skull.rotation.set(0.2, 0.4, 0.35);
    // Bleached curved ribcage + spine bones
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.65, 8), boneMat);
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, 0.09, -0.15);
    for (let r = 0; r < 5; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.14 - r * 0.008, 0.012, 6, 14, Math.PI), boneMat);
      rib.position.set(0, 0.09, -0.35 + r * 0.085);
      skelGrp.add(rib);
    }
    const femurL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.56, 6), boneMat);
    femurL.rotation.x = Math.PI / 2;
    femurL.rotation.z = 0.18;
    femurL.position.set(-0.14, 0.07, 0.42);
    const femurR = femurL.clone();
    femurR.rotation.z = -0.25;
    femurR.position.x = 0.18;
    skelGrp.add(skelPool, coatRags, skull, spine, femurL, femurR);
    this.scene.add(skelGrp);
    this.interactables.push({
      id: 'doctor_skeleton',
      type: 'skeleton',
      mesh: skull,
      pos: new THREE.Vector3(5.85 * CELL, 0.25, 8.15 * CELL),
    });

    // 2. SURGICAL KNIFE (Bistouri d'Autopsie) on Infirmary Surgical Gurney!
    const knifeGrp = new THREE.Group();
    knifeGrp.position.set(11.15 * CELL, 0.96, 7.38 * CELL);
    knifeGrp.rotation.y = 0.55;
    const kh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.028), woodMat);
    const kb = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.006, 0.042),
      new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.16, metalness: 0.92 })
    );
    kb.position.x = -0.18;
    const kBlood = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.009, 0.03), bloodWetMat);
    kBlood.position.x = -0.22;
    knifeGrp.add(kh, kb, kBlood);
    this.scene.add(knifeGrp);
    this.interactables.push({
      id: 'pickup_knife',
      type: 'knife',
      mesh: kb,
      object3D: knifeGrp,
      pos: knifeGrp.position.clone(),
      collected: false,
    });

    // 3. MEDKITS (+45 VIE) & ADRENALINE STIMULANT (+25 FORCE)
    const addMedkit = (id, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.12, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xcfd6d2, roughness: 0.65 })
      );
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 0.036), bloodWetMat);
      crossH.position.y = 0.065;
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.015, 0.12), bloodWetMat);
      crossV.position.y = 0.065;
      g.add(box, crossH, crossV);
      this.scene.add(g);
      this.interactables.push({
        id,
        type: 'medkit',
        mesh: box,
        object3D: g,
        pos: new THREE.Vector3(x, y, z),
        collected: false,
      });
    };
    addMedkit('medkit_guard', 1.65 * CELL, 0.86, 8.95 * CELL);
    this._addStaticBox(1.65 * CELL, 0.4, 8.95 * CELL, 0.65, 0.8, 0.65, woodMat, true);
    addMedkit('medkit_infirmary', 13.1 * CELL, 0.96, 6.32 * CELL);

    // Adrenaline Stimulant Syringe in Infirmary (+25 FORCE)
    const stimGrp = new THREE.Group();
    stimGrp.position.set(10.85 * CELL, 0.96, 6.28 * CELL);
    const stimCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: 0xe69f28, emissive: 0x8f5608, emissiveIntensity: 0.9 })
    );
    stimCore.rotation.z = Math.PI / 2;
    stimGrp.add(stimCore);
    this.scene.add(stimGrp);
    this.interactables.push({
      id: 'pickup_stimulant',
      type: 'stimulant',
      mesh: stimCore,
      object3D: stimGrp,
      pos: stimGrp.position.clone(),
      collected: false,
    });

    // 4. OPTIONAL LETHAL POISON REAGENTS + INFIRMARY BREW BENCH
    const addVial = (id, type, color, emissive, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.2, 12),
        new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.85, roughness: 0.2 })
      );
      g.add(m);
      this.scene.add(g);
      this.interactables.push({
        id,
        type,
        mesh: m,
        object3D: g,
        pos: new THREE.Vector3(x, y, z),
        collected: false,
      });
    };
    // Reagent A (Phenolic Acid) on Isolation Cell 02 floor shelf
    addVial('reagent_a', 'reagent_a', 0x4aa844, 0x1e5c1a, 2.48 * CELL, 0.86, 5.45 * CELL);
    // Reagent B (Necrolysis Concentrate) on Morgue autopsy table
    addVial('reagent_b', 'reagent_b', 0x9e1846, 0x620c28, 12.65 * CELL, 0.98, 2.75 * CELL);

    // Poison Brewing Burner on Infirmary Counter
    const brewBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 12), rustMat);
    brewBase.position.set(11.15 * CELL, 0.99, 6.28 * CELL);
    this.scene.add(brewBase);
    this.interactables.push({
      id: 'poison_station',
      type: 'poison_station',
      mesh: brewBase,
      pos: brewBase.position.clone(),
    });

    // 5. HEAVY RUSTED MORGUE GUILLOTINE FRAME (Good Ending 1 / Bad Ending 2!)
    const gX = 13.15 * CELL;
    const gZ = 1.48 * CELL;
    const guilGrp = new THREE.Group();
    guilGrp.position.set(gX, 0, gZ);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.65, 0.14), rustMat);
    postL.position.set(-0.48, 1.32, 0);
    const postR = postL.clone();
    postR.position.x = 0.48;
    const crossTop = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 0.18), rustMat);
    crossTop.position.set(0, 2.62, 0);
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.78, 0.48), woodMat);
    block.position.set(0, 0.39, 0);
    // Suspended angled razor steel guillotine blade coated in dried blood!
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.03), steelMat);
    blade.position.set(0, 2.15, 0);
    blade.rotation.z = 0.16;
    const bladeEdgeBlood = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.035), bloodWetMat);
    bladeEdgeBlood.position.set(0, 2.02, 0);
    bladeEdgeBlood.rotation.z = 0.16;
    guilGrp.add(postL, postR, crossTop, block, blade, bladeEdgeBlood);
    this.scene.add(guilGrp);
    this.colliders.push({ minX: gX - 0.56, maxX: gX + 0.56, minZ: gZ - 0.32, maxZ: gZ + 0.32 });
    this.interactables.push({
      id: 'morgue_guillotine',
      type: 'guillotine',
      mesh: block,
      pos: new THREE.Vector3(gX, 1.15, gZ + 0.32),
    });

    // 6. NORTH SERVICE BALCONY / SPIKED TRAP LEDGE (Secret Poison Balcony Ending!)
    const bX = 8.45 * CELL;
    const bZ = 1.12 * CELL;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 0.12), rustMat);
    rail.position.set(bX, 0.48, bZ);
    const baitTray = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.38), steelMat);
    baitTray.position.set(bX, 0.96, bZ + 0.12);
    this.scene.add(rail, baitTray);
    this.interactables.push({
      id: 'balcony_trap',
      type: 'balcony_trap',
      mesh: baitTray,
      pos: new THREE.Vector3(bX, 1.05, bZ + 0.22),
    });
  }

  _buildRealisticBlood() {
    // 1. Glossy wet arterial blood pools on concrete floors across Pavillon 04
    const pools = [
      { x: 5.5 * CELL, z: 8.1 * CELL, s: 1.55, seed: 1 },  // Just outside Guard Room door!
      { x: 7.45 * CELL, z: 6.2 * CELL, s: 2.1, seed: 2 },  // Under Main Corridor wheelchair!
      { x: 1.75 * CELL, z: 2.1 * CELL, s: 1.95, seed: 3 }, // Isolation Cell 03 floor
      { x: 11.4 * CELL, z: 7.55 * CELL, s: 2.25, seed: 4 },// Under Infirmary surgical gurney
      { x: 12.8 * CELL, z: 2.75 * CELL, s: 2.35, seed: 5 },// Beneath Morgue Drawer 04!
      { x: 7.5 * CELL, z: 10.2 * CELL, s: 1.65, seed: 6 }, // In front of Steel Exit Bulkhead
    ];
    for (const p of pools) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(p.s, p.s),
        this.textures.createBloodPoolMaterial(p.seed)
      );
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = p.seed * 1.1;
      m.position.set(p.x, 0.008, p.z);
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // 2. Gruesome smeared body drag trails along the corridors
    const trails = [
      { x: 7.42 * CELL, z: 4.9 * CELL, w: 1.25, h: 3.6, rotZ: 0.05, seed: 1 },
      { x: 5.2 * CELL, z: 4.5 * CELL, w: 1.15, h: 3.8, rotZ: Math.PI / 2 - 0.04, seed: 2 },
      { x: 11.8 * CELL, z: 4.45 * CELL, w: 1.2, h: 3.1, rotZ: Math.PI / 2 + 0.08, seed: 3 },
      { x: 6.9 * CELL, z: 1.5 * CELL, w: 1.1, h: 3.4, rotZ: Math.PI / 2, seed: 4 },
    ];
    for (const tr of trails) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(tr.w, tr.h),
        this.textures.createBloodDragTrailMaterial(tr.seed)
      );
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = tr.rotZ;
      m.position.set(tr.x, 0.009, tr.z);
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // 3. Desperate smeared bloody handprints on walls & near exits
    const hands = [
      { pos: [7 * CELL + 0.025, 1.38, 8.6 * CELL], rotY: Math.PI / 2, s: 0.56, seed: 1 },
      { pos: [8 * CELL - 0.025, 1.48, 6.4 * CELL], rotY: -Math.PI / 2, s: 0.62, seed: 2 },
      { pos: [13.97 * CELL, 1.42, 7.6 * CELL], rotY: -Math.PI / 2, s: 0.58, seed: 3 },
      { pos: [1.03 * CELL, 1.35, 1.8 * CELL], rotY: Math.PI / 2, s: 0.6, seed: 4 },
      { pos: [7.22 * CELL, 1.32, 10.94 * CELL], rotY: Math.PI, s: 0.64, seed: 5 }, // On exit bulkhead approach!
    ];
    for (const h of hands) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(h.s, h.s),
        this.textures.createBloodHandprintMaterial(h.seed)
      );
      m.position.set(h.pos[0], h.pos[1], h.pos[2]);
      m.rotation.y = h.rotY;
      this.scene.add(m);
    }

    // 4. High-velocity arterial wall splatter with dripping dark streaks
    const splatters = [
      { pos: [8 * CELL - 0.025, 1.62, 4.9 * CELL], rotY: -Math.PI / 2, s: 1.85, seed: 1 },
      { pos: [10.04 * CELL, 1.55, 7.35 * CELL], rotY: Math.PI / 2, s: 2.05, seed: 2 },
      { pos: [13.4 * CELL, 1.58, 1.03 * CELL], rotY: 0, s: 2.1, seed: 3 },
      { pos: [2.1 * CELL, 1.56, 1.03 * CELL], rotY: 0, s: 1.9, seed: 4 },
      { pos: [6.4 * CELL, 1.52, 1.03 * CELL], rotY: 0, s: 1.75, seed: 5 },
    ];
    for (const sp of splatters) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(sp.s, sp.s),
        this.textures.createBloodSplatterWallMaterial(sp.seed)
      );
      m.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      m.rotation.y = sp.rotY;
      this.scene.add(m);
    }
  }

  _buildExitBulkhead(rustMat) {
    const exitPos = cellToWorld(7, 10);
    const doorZ = 11 * CELL - 0.08;

    // Massive riveted steel security door
    const steelMat = this.textures.getMaterial('rustedMetal', 2, 2);
    const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.7, 0.24), steelMat);
    bulkhead.position.set(exitPos.x, 1.35, doorZ);
    this.scene.add(bulkhead);
    this.exitDoorMesh = bulkhead;

    // Heavy horizontal iron crossbar & wheel latch
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.34), rustMat);
    bar.position.set(exitPos.x, 1.25, doorZ - 0.04);
    this.scene.add(bar);

    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 8, 16), rustMat);
    wheel.position.set(exitPos.x + 0.48, 1.25, doorZ - 0.2);
    this.scene.add(wheel);

    // Status beacon above exit bulkhead (red dead -> pulsing green when powered)
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0x330908,
      emissive: 0xaa110d,
      emissiveIntensity: 1.4,
      roughness: 0.3,
    });
    this.exitBeaconMat = lampMat;
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12), lampMat);
    beacon.position.set(exitPos.x, 2.86, doorZ - 0.16);
    this.scene.add(beacon);

    this.exitLight = new THREE.PointLight(0xcc1a12, 1.8, 6.5, 1.8);
    this.exitLight.position.set(exitPos.x, 2.7, doorZ - 0.4);
    this.scene.add(this.exitLight);

    // Register exit door interactable
    this.interactables.push({
      id: 'exit_door',
      type: 'exit_door',
      mesh: bulkhead,
      pos: new THREE.Vector3(exitPos.x, 1.35, doorZ - 0.25),
    });

    // Breaker / Fuse Panel mounted on West wall of (7, 10) right next to the exit!
    const panelX = 7 * CELL + 0.12;
    const panelZ = 10.35 * CELL;
    this.breakerPos = new THREE.Vector3(panelX, 1.48, panelZ);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.88, 0.64), rustMat);
    box.position.copy(this.breakerPos);
    this.scene.add(box);

    // 3 Fuse slot indicator LEDs
    for (let i = 0; i < 3; i++) {
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x2a0808,
        emissive: 0x881410,
        emissiveIntensity: 1.0,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.09), ledMat);
      led.position.set(panelX + 0.11, 1.66, panelZ - 0.18 + i * 0.18);
      this.scene.add(led);
      this.fuseIndicators.push(ledMat);
    }

    // Power conduit pipe linking breaker box to exit bulkhead
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.8, 8), rustMat);
    conduit.position.set(panelX, 2.38, panelZ);
    this.scene.add(conduit);

    this.interactables.push({
      id: 'fuse_box',
      type: 'fuse_box',
      mesh: box,
      pos: this.breakerPos.clone(),
    });
  }

  _buildWallStorytelling(trimMat) {
    // Crooked vintage portraits along the Main Corridor
    const portraitSpots = [
      { x: 7 * CELL + 0.04, y: 1.72, z: 9.2 * CELL, rotY: Math.PI / 2, tilt: 0.07, seed: 1 },
      { x: 8 * CELL - 0.04, y: 1.74, z: 5.5 * CELL, rotY: -Math.PI / 2, tilt: -0.11, seed: 2 },
      { x: 7 * CELL + 0.04, y: 1.68, z: 3.4 * CELL, rotY: Math.PI / 2, tilt: 0.09, seed: 3 },
    ];
    for (const p of portraitSpots) {
      const grp = new THREE.Group();
      grp.position.set(p.x, p.y, p.z);
      grp.rotation.y = p.rotY;
      grp.rotation.z = p.tilt;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.86, 0.05), trimMat);
      const canvas = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.72),
        this.textures.createCreepyPortrait(p.seed)
      );
      canvas.position.z = 0.028;
      grp.add(frame, canvas);
      this.scene.add(grp);
    }

    // Chilling scratched / blood wall warnings
    const decals = [
      {
        lines: ['NE REGARDE', 'PAS DERRIÈRE'],
        blood: true,
        pos: new THREE.Vector3(1 * CELL + 0.03, 1.65, 4.5 * CELL),
        rotY: Math.PI / 2,
      },
      {
        lines: ['ÉTEINS LA', 'LUMIÈRE'],
        blood: false,
        pos: new THREE.Vector3(7.5 * CELL, 1.58, 1 * CELL + 0.03),
        rotY: 0,
      },
      {
        lines: ['IL ÉCOUTE'],
        blood: true,
        pos: new THREE.Vector3(13.97 * CELL, 1.62, 2.4 * CELL),
        rotY: -Math.PI / 2,
      },
    ];

    for (const d of decals) {
      const mat = this.textures.createWallDecal(d.lines, d.blood);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.9), mat);
      mesh.position.copy(d.pos);
      mesh.rotation.y = d.rotY;
      this.scene.add(mesh);
    }
  }

  _buildDoors() {
    const doorSpecs = [
      { id: 'door_guard', cx: 4, cz: 8, axis: 'z', locked: false, keyId: null, name: 'Salle de Garde' },
      { id: 'door_iso_cell3', cx: 2, cz: 3, axis: 'x', locked: false, keyId: null, name: 'Chambre 03' },
      { id: 'door_iso_service', cx: 3, cz: 2, axis: 'z', locked: false, keyId: null, name: 'Couloir de Service' },
      { id: 'door_infirmary', cx: 8, cz: 7, axis: 'z', locked: true, keyId: 'key_infirmary', name: 'Infirmerie' },
      { id: 'door_morgue', cx: 10, cz: 4, axis: 'z', locked: true, keyId: 'key_morgue', name: 'Morgue' },
      { id: 'door_morgue_service', cx: 11, cz: 2, axis: 'z', locked: false, keyId: null, name: 'Accès Service Morgue' },
    ];

    const doorMat = this.textures.getMaterial('woodDoor', 1, 1);
    const frameMat = this.textures.getMaterial('darkWood', 1, 1);
    const brassMat = new THREE.MeshStandardMaterial({ color: 0x8b6f3c, roughness: 0.4, metalness: 0.8 });

    const doorW = 1.24;
    const doorH = 2.38;

    for (const spec of doorSpecs) {
      const center = cellToWorld(spec.cx, spec.cz);
      const group = new THREE.Group();
      group.position.copy(center);
      if (spec.axis === 'z') {
        group.rotation.y = Math.PI / 2;
      }
      this.scene.add(group);

      // Side wall cheeks filling the rest of the 2.6m corridor cell around the 1.24m doorframe
      const cheekW = (CELL - doorW) / 2;
      const wallMat = this.textures.getMaterial('panelWall', 1, 1);
      const leftCheek = new THREE.Mesh(new THREE.BoxGeometry(cheekW, WALL_H, 0.22), wallMat);
      leftCheek.position.set(-(doorW / 2 + cheekW / 2), WALL_H / 2, 0);
      const rightCheek = new THREE.Mesh(new THREE.BoxGeometry(cheekW, WALL_H, 0.22), wallMat);
      rightCheek.position.set(doorW / 2 + cheekW / 2, WALL_H / 2, 0);
      const transom = new THREE.Mesh(new THREE.BoxGeometry(doorW, WALL_H - doorH, 0.22), wallMat);
      transom.position.set(0, doorH + (WALL_H - doorH) / 2, 0);
      group.add(leftCheek, rightCheek, transom);

      // Doorframe trim
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.1, doorH, 0.28), frameMat);
      postL.position.set(-doorW / 2, doorH / 2, 0);
      const postR = postL.clone();
      postR.position.x = doorW / 2;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.14, 0.1, 0.28), frameMat);
      topBar.position.set(0, doorH, 0);
      group.add(postL, postR, topBar);

      // Hinged door leaf pivot at left edge
      const pivot = new THREE.Group();
      pivot.position.set(-doorW / 2 + 0.04, 0, 0);
      group.add(pivot);

      const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.08, doorH - 0.04, 0.08), doorMat);
      leaf.position.set((doorW - 0.08) / 2, doorH / 2, 0);
      pivot.add(leaf);

      // Brass doorknobs on both sides
      const knobF = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), brassMat);
      knobF.position.set(doorW - 0.22, 1.08, 0.075);
      const knobB = knobF.clone();
      knobB.position.z = -0.075;
      pivot.add(knobF, knobB);

      // Door collision box when closed (active only when angle < 0.7)
      const col = spec.axis === 'z'
        ? { minX: center.x - 0.18, maxX: center.x + 0.18, minZ: center.z - CELL / 2, maxZ: center.z + CELL / 2 }
        : { minX: center.x - CELL / 2, maxX: center.x + CELL / 2, minZ: center.z - 0.18, maxZ: center.z + 0.18 };
      col.doorId = spec.id;
      col.active = true;
      this.colliders.push(col);

      // Cheek solid colliders (always active so player walks through the doorway opening cleanly)
      if (spec.axis === 'z') {
        this.colliders.push({ minX: center.x - 0.18, maxX: center.x + 0.18, minZ: center.z - CELL / 2, maxZ: center.z - doorW / 2 });
        this.colliders.push({ minX: center.x - 0.18, maxX: center.x + 0.18, minZ: center.z + doorW / 2, maxZ: center.z + CELL / 2 });
      } else {
        this.colliders.push({ minX: center.x - CELL / 2, maxX: center.x - doorW / 2, minZ: center.z - 0.18, maxZ: center.z + 0.18 });
        this.colliders.push({ minX: center.x + doorW / 2, maxX: center.x + CELL / 2, minZ: center.z - 0.18, maxZ: center.z + 0.18 });
      }

      const doorObj = {
        id: spec.id,
        cx: spec.cx,
        cz: spec.cz,
        pos: center.clone(),
        pivot,
        leaf,
        collider: col,
        open: false,
        angle: 0,
        targetAngle: 0,
        locked: spec.locked,
        keyId: spec.keyId,
        rattleTimer: 0,
      };
      this.doors.push(doorObj);

      this.interactables.push({
        id: spec.id,
        type: 'door',
        mesh: leaf,
        pos: center.clone().add(new THREE.Vector3(0, 1.2, 0)),
        door: doorObj,
      });
    }
  }

  _buildLockers() {
    // 5 Louvered Hiding Lockers placed across every wing so stealth & hiding always feels fair and tense!
    const lockerSpecs = [
      { id: 'locker_guard', x: 1.22 * CELL, z: 9.45 * CELL, rotY: 0 },              // Guard Room South-West
      { id: 'locker_iso', x: 1.25 * CELL, z: 5.55 * CELL, rotY: Math.PI },           // Isolation South
      { id: 'locker_service', x: 5.5 * CELL, z: 1.22 * CELL, rotY: 0 },              // Service Tunnel
      { id: 'locker_infirmary', x: 13.55 * CELL, z: 8.45 * CELL, rotY: -Math.PI / 2 }, // Infirmary East
      { id: 'locker_morgue', x: 12.22 * CELL, z: 1.3 * CELL, rotY: 0 },              // Morgue North
    ];

    const metalMat = this.textures.getMaterial('rustedMetal', 1, 2);
    const woodMat = this.textures.getMaterial('darkWood', 1, 1);

    for (const s of lockerSpecs) {
      const grp = new THREE.Group();
      grp.position.set(s.x, 0, s.z);
      grp.rotation.y = s.rotY;
      this.scene.add(grp);

      // Locker cabinet carcass
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.22, 0.78), metalMat);
      body.position.y = 1.11;
      grp.add(body);

      // Louvered vent slats on front face (visual tell that this is a hiding locker!)
      for (let i = 0; i < 6; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.045, 0.04), woodMat);
        slat.position.set(0, 1.52 + i * 0.085, 0.39);
        slat.rotation.x = 0.25;
        grp.add(slat);
      }

      // Metal handle
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.06), woodMat);
      handle.position.set(0.32, 1.12, 0.41);
      grp.add(handle);

      // Static collider
      this.colliders.push({
        minX: s.x - 0.52,
        maxX: s.x + 0.52,
        minZ: s.z - 0.48,
        maxZ: s.z + 0.48,
      });

      // Forward direction pointing OUT of the locker
      const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.rotY);
      const exitPos = new THREE.Vector3(s.x, 0, s.z).addScaledVector(forward, 1.05);
      const insidePos = new THREE.Vector3(s.x, 1.48, s.z).addScaledVector(forward, 0.28);

      const locker = {
        id: s.id,
        pos: new THREE.Vector3(s.x, 1.2, s.z),
        insidePos,
        exitPos,
        lookYaw: Math.atan2(-forward.x, -forward.z), // Looking out through slats
        forward,
      };
      this.lockers.push(locker);

      this.interactables.push({
        id: s.id,
        type: 'locker',
        mesh: body,
        pos: new THREE.Vector3(s.x, 1.25, s.z).addScaledVector(forward, 0.4),
        locker,
      });
    }
  }

  _buildPropsAndPickups() {
    const woodMat = this.textures.getMaterial('darkWood', 1, 1);
    const rustMat = this.textures.getMaterial('rustedMetal', 1, 1);
    const steelMat = this.textures.getMaterial('morgueSteel', 1, 1);
    const sheetMat = new THREE.MeshStandardMaterial({ color: 0x8b8676, roughness: 0.92 });
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xd6c7a8,
      emissive: 0x261f12,
      emissiveIntensity: 0.35,
      roughness: 0.85,
    });

    // Helper for pickupable items
    const addNote = (id, noteKey, x, y, z, rotY = 0) => {
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.015, 0.36), paperMat);
      sheet.position.set(x, y, z);
      sheet.rotation.y = rotY;
      this.scene.add(sheet);
      this.interactables.push({
        id,
        type: 'note',
        noteKey,
        mesh: sheet,
        pos: new THREE.Vector3(x, y, z),
      });
    };

    const addFuse = (id, x, y, z) => {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.24, 12),
        new THREE.MeshStandardMaterial({ color: 0xb68a3e, emissive: 0x452809, emissiveIntensity: 0.5, roughness: 0.38, metalness: 0.65 })
      );
      body.rotation.z = Math.PI / 2;
      const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12), steelMat);
      capL.rotation.z = Math.PI / 2;
      capL.position.x = -0.11;
      const capR = capL.clone();
      capR.position.x = 0.11;
      grp.add(body, capL, capR);
      this.scene.add(grp);

      this.interactables.push({
        id,
        type: 'fuse',
        mesh: body,
        object3D: grp,
        pos: new THREE.Vector3(x, y, z),
        collected: false,
      });
    };

    const addKey = (id, keyId, promptKey, x, y, z) => {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      const brass = new THREE.MeshStandardMaterial({
        color: 0xd4ad5a,
        emissive: 0x46310c,
        emissiveIntensity: 0.55,
        roughness: 0.32,
        metalness: 0.85,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.012, 8, 14), brass);
      ring.rotation.x = Math.PI / 2;
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.022), brass);
      shaft.position.x = 0.095;
      const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.034), brass);
      teeth.position.set(0.14, 0, 0.022);
      grp.add(ring, shaft, teeth);
      this.scene.add(grp);

      this.interactables.push({
        id,
        type: 'key',
        keyId,
        promptKey,
        mesh: shaft,
        object3D: grp,
        pos: new THREE.Vector3(x, y, z),
        collected: false,
      });
    };

    // ===== 1. SALLE DE GARDE (Starting Room: cols 1-3, rows 7-9) =====
    const deskX = 2.3 * CELL;
    const deskZ = 7.55 * CELL;
    // Sculpted wooden guard desk (tabletop + side drawer pedestal + legs + knee space, NOT a plain cube!)
    this.colliders.push({
      minX: deskX - 0.88,
      maxX: deskX + 0.88,
      minZ: deskZ - 0.46,
      maxZ: deskZ + 0.46,
    });
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.07, 0.88), woodMat);
    deskTop.position.set(deskX, 0.81, deskZ);
    const deskModesty = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 0.05), woodMat);
    deskModesty.position.set(deskX, 0.52, deskZ - 0.36);
    const drawerPed = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.76, 0.78), woodMat);
    drawerPed.position.set(deskX + 0.58, 0.39, deskZ);
    const legFL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.78, 0.07), woodMat);
    legFL.position.set(deskX - 0.78, 0.39, deskZ + 0.36);
    const legBL = legFL.clone();
    legBL.position.z = deskZ - 0.36;
    const brassPullMat = new THREE.MeshStandardMaterial({ color: 0x8b6f3c, roughness: 0.42, metalness: 0.8 });
    for (let i = 0; i < 3; i++) {
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.03), brassPullMat);
      pull.position.set(deskX + 0.58, 0.22 + i * 0.22, deskZ + 0.4);
      this.scene.add(pull);
    }
    this.scene.add(deskTop, deskModesty, drawerPed, legFL, legBL);

    // Vintage CRT security monitor with procedural phosphor scanline screen + power LED
    const crtGrp = new THREE.Group();
    crtGrp.position.set(deskX - 0.46, 1.03, deskZ - 0.08);
    crtGrp.rotation.y = 0.24;
    const crtBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.4), rustMat);
    const crtBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.16), rustMat);
    crtBack.position.z = -0.24;
    const crtBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.34, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x1a1c19, roughness: 0.75 })
    );
    crtBezel.position.z = 0.19;

    const crtCanvas = document.createElement('canvas');
    crtCanvas.width = 256;
    crtCanvas.height = 192;
    const cctx = crtCanvas.getContext('2d');
    const cgrad = cctx.createRadialGradient(128, 96, 12, 128, 96, 145);
    cgrad.addColorStop(0, '#3a6e4b');
    cgrad.addColorStop(1, '#0b1810');
    cctx.fillStyle = cgrad;
    cctx.fillRect(0, 0, 256, 192);
    cctx.fillStyle = 'rgba(0,0,0,0.34)';
    for (let y = 0; y < 192; y += 4) cctx.fillRect(0, y, 256, 2);
    cctx.fillStyle = 'rgba(150, 235, 170, 0.75)';
    cctx.font = 'bold 14px monospace';
    cctx.fillText('CAM-04  COULOIR NORD', 14, 24);
    cctx.fillText('SIGNAL PERDU // 02:14', 14, 174);
    cctx.strokeStyle = 'rgba(130, 220, 150, 0.38)';
    cctx.strokeRect(10, 34, 236, 122);
    const crtTex = new THREE.CanvasTexture(crtCanvas);
    crtTex.colorSpace = THREE.SRGBColorSpace;
    const crtScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.25), new THREE.MeshBasicMaterial({ map: crtTex }));
    crtScreen.position.z = 0.214;
    const crtLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.015, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x5ae06a })
    );
    crtLed.position.set(0.15, -0.14, 0.21);
    crtGrp.add(crtBody, crtBack, crtBezel, crtScreen, crtLed);
    this.scene.add(crtGrp);

    const crtGlow = new THREE.PointLight(0x4b8f5c, 2.4, 4.5);
    crtGlow.position.set(deskX - 0.38, 1.08, deskZ + 0.28);
    this.scene.add(crtGlow);

    // Starting Flashlight resting on the Guard Desk (casts live beam until picked up!)
    const flashGrp = new THREE.Group();
    flashGrp.position.set(deskX + 0.15, 0.875, deskZ + 0.16);
    flashGrp.rotation.y = -0.35;
    const fBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.26, 12), rustMat);
    fBody.rotation.z = Math.PI / 2;
    const fHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.034, 0.07, 12),
      new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xffd28a, emissiveIntensity: 0.8 })
    );
    fHead.rotation.z = Math.PI / 2;
    fHead.position.x = 0.14;
    flashGrp.add(fBody, fHead);
    this.scene.add(flashGrp);

    const deskFlashGlow = new THREE.PointLight(0xffd796, 3.8, 4.8);
    deskFlashGlow.position.set(deskX + 0.32, 0.96, deskZ + 0.22);
    this.scene.add(deskFlashGlow);
    this.deskFlashlightObj = flashGrp;
    this.deskFlashlightGlow = deskFlashGlow;

    this.interactables.push({
      id: 'pickup_flashlight',
      type: 'flashlight',
      mesh: fBody,
      object3D: flashGrp,
      pos: flashGrp.position.clone(),
      collected: false,
    });

    // Guard Note & Infirmary Key right in the Guard Room
    addNote('note_guard', 'note_guard', deskX + 0.56, 0.855, deskZ - 0.08, 0.18);
    // Filing cabinet holding Infirmary Key
    this._addStaticBox(3.55 * CELL, 0.68, 7.35 * CELL, 0.65, 1.36, 0.62, rustMat, true);
    addKey('key_infirmary_item', 'key_infirmary', 'takeKeyInfirmary', 3.55 * CELL, 1.38, 7.35 * CELL);

    // ===== 2. MAIN CORRIDOR CREEPY WHEELCHAIR (Relocates behind player's back!) =====
    this.wheelchair = this._createWheelchair(rustMat, woodMat);
    this.wheelchair.position.set(7.48 * CELL, 0, 5.7 * CELL);
    this.wheelchair.rotation.y = Math.PI * 0.88;
    this.scene.add(this.wheelchair);

    // ===== 3. ISOLATION WARD (cols 1-2, rows 4-5 & Chambre 03 rows 1-2) =====
    // Iron patient bed in Isolation South
    this._addStaticBox(1.55 * CELL, 0.34, 4.45 * CELL, 1.9, 0.52, 0.96, rustMat, true);
    const matt1 = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.16, 0.88), sheetMat);
    matt1.position.set(1.55 * CELL, 0.68, 4.45 * CELL);
    this.scene.add(matt1);
    // Nightstand with Note 2
    this._addStaticBox(2.58 * CELL, 0.38, 5.52 * CELL, 0.56, 0.76, 0.56, woodMat, true);
    addNote('note_iso', 'note_iso', 2.58 * CELL, 0.78, 5.52 * CELL, -0.22);

    // Chambre d'Isolement 03 (cols 1-2, rows 1-2): Music box + FUSE #1!
    this._addStaticBox(1.55 * CELL, 0.42, 1.38 * CELL, 1.15, 0.84, 0.64, woodMat, true);
    // Eerie antique music box
    const mb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.18), woodMat);
    mb.position.set(1.38 * CELL, 0.91, 1.38 * CELL);
    this.scene.add(mb);
    this.musicBoxPos = mb.position.clone();
    addFuse('fuse_1', 1.72 * CELL, 0.89, 1.38 * CELL);

    // ===== 4. INFIRMARY (cols 9-13, rows 6-8) =====
    // Surgical gurney in center
    this._addStaticBox(11.4 * CELL, 0.44, 7.5 * CELL, 2.05, 0.78, 0.86, steelMat, true);
    const gurneySheet = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.12, 0.82), sheetMat);
    gurneySheet.position.set(11.4 * CELL, 0.89, 7.5 * CELL);
    this.scene.add(gurneySheet);

    // Infirmary counter along North wall (row 6) holding FUSE #2, MORGUE KEY & Note 3
    this._addStaticBox(12.2 * CELL, 0.46, 6.28 * CELL, 2.6, 0.92, 0.62, steelMat, true);
    addFuse('fuse_2', 11.75 * CELL, 0.96, 6.28 * CELL);
    addKey('key_morgue_item', 'key_morgue', 'takeKeyMorgue', 12.45 * CELL, 0.94, 6.28 * CELL);
    addNote('note_infirmary', 'note_infirmary', 12.95 * CELL, 0.935, 6.28 * CELL, 0.14);

    // ===== 5. MORGUE / COLD STORAGE (cols 11-13, rows 1-4) =====
    // Stainless steel body-drawer bank along East wall (col 13.75, rows 2-3)
    const bankX = 13.72 * CELL;
    this._addStaticBox(bankX, 1.15, 2.5 * CELL, 0.56, 2.3, 3.2, steelMat, true);

    // Sliding Drawer 04 (slides out with screech when player enters Morgue!)
    const drawerGrp = new THREE.Group();
    drawerGrp.position.set(bankX - 0.3, 1.05, 2.75 * CELL);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.82), steelMat);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.74), steelMat);
    tray.position.x = 0.65;
    const handleD = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.24), rustMat);
    handleD.position.x = -0.08;
    drawerGrp.add(slab, tray, handleD);
    this.scene.add(drawerGrp);
    this.morgueDrawer04 = drawerGrp;
    this.morgueDrawerBaseX = drawerGrp.position.x;

    // Autopsy table in center of Morgue holding FUSE #3 & Note 4
    this._addStaticBox(12.55 * CELL, 0.44, 3.2 * CELL, 0.95, 0.88, 1.95, steelMat, true);
    addFuse('fuse_3', 12.55 * CELL, 0.93, 3.05 * CELL);
    addNote('note_morgue', 'note_morgue', 12.55 * CELL, 0.9, 3.42 * CELL, -0.15);

    // Dripping water sound positions
    this.dripPoints.push(
      cellToWorld(7, 5),
      cellToWorld(6, 1),
      cellToWorld(12, 2),
      cellToWorld(2, 4)
    );
  }

  _createWheelchair(metalMat, woodMat) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.52), woodMat);
    seat.position.y = 0.54;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.06), woodMat);
    back.position.set(0, 0.88, -0.24);
    const wheelL = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 8, 18), metalMat);
    wheelL.rotation.y = Math.PI / 2;
    wheelL.position.set(-0.32, 0.34, -0.05);
    const wheelR = wheelL.clone();
    wheelR.position.x = 0.32;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.52), metalMat);
    armL.position.set(-0.27, 0.74, 0);
    const armR = armL.clone();
    armR.position.x = 0.27;
    g.add(seat, back, wheelL, wheelR, armL, armR);
    return g;
  }

  _buildLighting() {
    // Deep oppressive near-zero cold ambient so flashlight and practical bulbs rule the mood
    const amb = new THREE.AmbientLight(0x16191e, 0.14);
    this.scene.add(amb);

    const glowTex = this.textures.createGlowSpriteTexture();

    const addHangingBulb = (cx, cz, color, intensity, distance, name = '') => {
      const pos = cellToWorld(cx, cz);
      const grp = new THREE.Group();
      grp.position.set(pos.x, WALL_H, pos.z);
      this.scene.add(grp);

      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.56, 6),
        new THREE.MeshBasicMaterial({ color: 0x111111 })
      );
      cord.position.y = -0.28;
      grp.add(cord);

      const bulbMat = new THREE.MeshBasicMaterial({ color });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), bulbMat);
      bulb.scale.set(0.85, 1.35, 0.85);
      bulb.position.y = -0.58;
      grp.add(bulb);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.y = -0.58;
      halo.scale.set(0.62, 0.62, 1);
      grp.add(halo);

      const light = new THREE.PointLight(color, intensity, distance, 1.9);
      light.position.y = -0.68;
      grp.add(light);

      const entry = {
        name,
        group: grp,
        light,
        bulbMat,
        halo,
        baseIntensity: intensity,
        baseColor: new THREE.Color(color),
        phase: Math.random() * 10,
        shattered: false,
        strobeTimer: 0,
        pos: new THREE.Vector3(pos.x, WALL_H - 0.65, pos.z),
      };
      this.practicalLights.push(entry);
      return entry;
    };

    // Guard Room warm tungsten Edison bulb (calibrated for Three.js physical candela decay)
    addHangingBulb(2.1, 8.1, 0xffa048, 8.5, 11.5, 'guard');
    // Main Corridor dim distant bulbs
    addHangingBulb(7.0, 9.2, 0xff9238, 6.8, 11.0, 'corridor_south');
    addHangingBulb(7.0, 5.2, 0xff963c, 6.2, 11.0, 'corridor_mid');
    addHangingBulb(7.0, 2.2, 0xe88635, 5.0, 10.0, 'corridor_north');
    // Isolation Cell 03 bulb (shatters during Horror Event #1!)
    this.isoBulb = addHangingBulb(1.5, 1.6, 0xffa652, 7.8, 10.5, 'iso3');
    // Infirmary sickly greenish fluorescent tube light (strobes during Event #2!)
    this.infirmaryLight = addHangingBulb(11.4, 7.2, 0xa8d6b8, 9.2, 13.0, 'infirmary');
    // Morgue cold mortuary light
    addHangingBulb(12.5, 2.6, 0x7ba4c4, 7.4, 12.0, 'morgue');
    // North Service Tunnel crimson emergency bulb
    addHangingBulb(6.8, 1.0, 0xc42218, 6.2, 10.5, 'service_red');
  }

  _buildAmbientDust() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (1 + Math.random() * 13) * CELL;
      positions[i * 3 + 1] = 0.25 + Math.random() * (WALL_H - 0.5);
      positions[i * 3 + 2] = (1 + Math.random() * 10) * CELL;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustTex = this.textures.createDustParticleTexture();
    this.dustPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: dustTex,
        color: 0xd8c8a8,
        size: 0.032,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.scene.add(this.dustPoints);
  }

  shatterIsoBulb() {
    if (!this.isoBulb || this.isoBulb.shattered) return;
    this.isoBulb.shattered = true;
    this.isoBulb.light.intensity = 0;
    this.isoBulb.halo.visible = false;
    this.isoBulb.bulbMat.color.setHex(0x111111);
  }

  updateFuseIndicators(installedCount) {
    for (let i = 0; i < this.fuseIndicators.length; i++) {
      const mat = this.fuseIndicators[i];
      if (i < installedCount) {
        mat.color.setHex(0x3a6e2c);
        mat.emissive.setHex(0x5ae044);
        mat.emissiveIntensity = 1.6;
      } else {
        mat.color.setHex(0x2a0808);
        mat.emissive.setHex(0x881410);
        mat.emissiveIntensity = 1.0;
      }
    }
    if (installedCount >= 3) {
      this.powerRestored = true;
      this.exitBeaconMat.emissive.setHex(0x4de654);
      this.exitLight.color.setHex(0x4de654);
      this.exitLight.intensity = 3.2;
    }
  }

  resolveCircleCollision(pos, radius = 0.34) {
    // Iterative AABB circle push-out (smooth wall sliding, zero snagging)
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        if (c.doorId && !c.active) continue;
        const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Fallback push out along shallowest axis
            const penL = Math.abs(pos.x - c.minX);
            const penR = Math.abs(c.maxX - pos.x);
            const penT = Math.abs(pos.z - c.minZ);
            const penB = Math.abs(c.maxZ - pos.z);
            const minP = Math.min(penL, penR, penT, penB);
            if (minP === penL) pos.x = c.minX - radius;
            else if (minP === penR) pos.x = c.maxX + radius;
            else if (minP === penT) pos.z = c.minZ - radius;
            else pos.z = c.maxZ + radius;
          }
        }
      }
    }
  }

  hasLineOfSight(from, to) {
    // Fast 2D DDA/stepped raycast across wall cells & closed doors
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25) return true;
    const steps = Math.ceil(dist / 0.35);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = from.x + dx * t;
      const sz = from.z + dz * t;
      const { cx, cz } = worldToCell(sx, sz);
      if (!this.isWalkableCell(cx, cz)) return false;
      // Check closed doors
      for (const d of this.doors) {
        if (!d.collider.active) continue;
        if (
          sx >= d.collider.minX && sx <= d.collider.maxX &&
          sz >= d.collider.minZ && sz <= d.collider.maxZ
        ) {
          return false;
        }
      }
    }
    return true;
  }

  findGridPath(startPos, goalPos) {
    const start = worldToCell(startPos.x, startPos.z);
    const goal = worldToCell(goalPos.x, goalPos.z);
    if (start.cx === goal.cx && start.cz === goal.cz) return [goalPos.clone()];

    const key = (x, z) => `${x},${z}`;
    const open = [{ cx: start.cx, cz: start.cz, g: 0, f: 0 }];
    const cameFrom = new Map();
    const gScore = new Map([[key(start.cx, start.cz), 0]]);
    const closed = new Set();

    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
    ];

    let iterations = 0;
    while (open.length > 0 && iterations++ < 220) {
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift();
      const ck = key(cur.cx, cur.cz);
      if (cur.cx === goal.cx && cur.cz === goal.cz) {
        // Reconstruct world path
        const path = [];
        let trace = ck;
        while (trace && trace !== key(start.cx, start.cz)) {
          const [px, pz] = trace.split(',').map(Number);
          path.unshift(cellToWorld(px, pz));
          trace = cameFrom.get(trace);
        }
        return path;
      }
      closed.add(ck);

      for (const [dx, dz] of dirs) {
        const nx = cur.cx + dx;
        const nz = cur.cz + dz;
        const nk = key(nx, nz);
        if (closed.has(nk) || !this.isWalkableCell(nx, nz)) continue;

        // Avoid walking through locked doors unless unlocked
        let blockedByLock = false;
        for (const d of this.doors) {
          if (d.cx === nx && d.cz === nz && d.locked) {
            blockedByLock = true;
            break;
          }
        }
        if (blockedByLock) continue;

        const tentative = cur.g + 1;
        if (tentative < (gScore.get(nk) ?? Infinity)) {
          cameFrom.set(nk, ck);
          gScore.set(nk, tentative);
          const h = Math.abs(nx - goal.cx) + Math.abs(nz - goal.cz);
          open.push({ cx: nx, cz: nz, g: tentative, f: tentative + h });
        }
      }
    }
    return [goalPos.clone()];
  }

  update(dt, time, entityPos, entityActive) {
    // Smoothly animate swinging doors & rattle horror effects
    for (const d of this.doors) {
      d.targetAngle = d.open ? Math.PI * 0.56 : 0;
      d.angle += (d.targetAngle - d.angle) * Math.min(1, dt * 6.5);
      let rattle = 0;
      if (d.rattleTimer > 0) {
        d.rattleTimer -= dt;
        rattle = Math.sin(time * 58) * 0.065;
      }
      d.pivot.rotation.y = d.angle + rattle;
      d.collider.active = d.angle < 0.55;
    }

    // Morgue Drawer 04 eerie smooth slide-out
    if (this.morgueDrawerTriggered && this.morgueDrawer04 && this.morgueDrawerOpen < 1) {
      this.morgueDrawerOpen = Math.min(1, this.morgueDrawerOpen + dt * 0.62);
      this.morgueDrawer04.position.x = this.morgueDrawerBaseX - this.morgueDrawerOpen * 0.92;
    }

    // Practical lights: subtle sway, electrical flicker when Entity approaches, crimson emergency mode
    for (const pl of this.practicalLights) {
      if (pl.shattered) continue;

      pl.group.rotation.z = Math.sin(time * 0.8 + pl.phase) * 0.025;

      let mult = 1.0 + Math.sin(time * 18 + pl.phase) * 0.03;

      // Entity proximity causes violent creepy electrical interference!
      if (entityActive && entityPos) {
        const dist = pl.pos.distanceTo(entityPos);
        if (dist < 10.5) {
          const near = 1 - dist / 10.5;
          if (Math.random() < near * 0.45) {
            mult *= 0.08 + Math.random() * 0.45;
          }
        }
      }

      if (pl.strobeTimer > 0) {
        pl.strobeTimer -= dt;
        mult = Math.sin(time * 42) > 0.1 ? 1.7 : 0.04;
      }

      // Emergency red surge after Fuse 2
      if (this.emergencyMode && pl.name.startsWith('corridor')) {
        pl.light.color.setHex(0xb81a14);
        pl.bulbMat.color.setHex(0xe02820);
        pl.halo.material.color.setHex(0xc81e18);
        mult *= 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3.6 + pl.phase));
      } else {
        pl.light.color.copy(pl.baseColor);
      }

      pl.light.intensity = pl.baseIntensity * mult;
      pl.halo.material.opacity = Math.min(0.65, 0.45 * mult);
    }

    // Gentle wheelchair eerie micro-rock
    if (this.wheelchair) {
      this.wheelchair.rotation.x = Math.sin(time * 1.4) * 0.012;
    }
  }
}
