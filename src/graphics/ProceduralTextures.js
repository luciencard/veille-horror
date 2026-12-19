import * as THREE from 'three';

/**
 * Handcrafted Procedural PBR Texture Synthesis (Albedo + Bump + Roughness).
 * Gives every wall, floor, door, tile, metal pipe, and skin surface genuine
 * analog grime, damp stains, mold streaks, scratches, and material breakup.
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w = 512, h = 512) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function createValueNoise2D(size, seed) {
  const rng = mulberry32(seed);
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();

  const sample = (x, y) => {
    const xi = ((Math.floor(x) % size) + size) % size;
    const yi = ((Math.floor(y) % size) + size) % size;
    const x1 = (xi + 1) % size;
    const y1 = (yi + 1) % size;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = grid[yi * size + xi];
    const n10 = grid[yi * size + x1];
    const n01 = grid[y1 * size + xi];
    const n11 = grid[y1 * size + x1];
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  };

  return (u, v, octaves = 4) => {
    let val = 0;
    let amp = 0.5;
    let freq = 4;
    let norm = 0;
    for (let o = 0; o < octaves; o++) {
      val += sample(u * freq, v * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return val / norm;
  };
}

function configureTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export class TextureLibrary {
  constructor() {
    this.cache = new Map();
  }

  getMaterial(type, repeatX = 1, repeatY = 1) {
    const key = `${type}_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key);

    let mat;
    switch (type) {
      case 'plasterWall':
        mat = this._buildPlasterWall(repeatX, repeatY);
        break;
      case 'panelWall':
        mat = this._buildPanelWall(repeatX, repeatY);
        break;
      case 'floorConcrete':
        mat = this._buildFloorConcrete(repeatX, repeatY);
        break;
      case 'infirmaryTile':
        mat = this._buildInfirmaryTile(repeatX, repeatY);
        break;
      case 'morgueTile':
        mat = this._buildMorgueWall(repeatX, repeatY);
        break;
      case 'ceilingDirty':
        mat = this._buildCeiling(repeatX, repeatY);
        break;
      case 'woodDoor':
        mat = this._buildWoodDoor();
        break;
      case 'rustedMetal':
        mat = this._buildRustedMetal(repeatX, repeatY);
        break;
      case 'darkWood':
        mat = this._buildDarkWood(repeatX, repeatY);
        break;
      case 'morgueSteel':
        mat = this._buildMorgueSteel(repeatX, repeatY);
        break;
      case 'monsterSkin':
        mat = this._buildMonsterSkin();
        break;
      case 'monsterRag':
        mat = this._buildMonsterRag();
        break;
      default:
        mat = this._buildPlasterWall(repeatX, repeatY);
    }

    this.cache.set(key, mat);
    return mat;
  }

  _buildPlasterWall(rx, ry) {
    const size = 512;
    const c = makeCanvas(size, size);
    const b = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    const noise = createValueNoise2D(64, 101);
    const rng = mulberry32(421);

    const img = ctx.createImageData(size, size);
    const bimg = bctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      // Damp dark mold rises from the bottom; water leaks from top
      const bottomDamp = Math.pow(Math.max(0, (v - 0.62) / 0.38), 1.7);
      const topLeak = Math.pow(Math.max(0, (0.26 - v) / 0.26), 2.1);

      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = noise(u, v, 5);
        const streak = noise(u * 6, v * 0.6, 3);
        const fine = noise(u * 12, v * 12, 2);

        // Institutional sickly olive-taupe peeling plaster
        let r = 92 + (n - 0.5) * 42 + (fine - 0.5) * 16;
        let g = 88 + (n - 0.5) * 38 + (fine - 0.5) * 15;
        let bl = 74 + (n - 0.5) * 32 + (fine - 0.5) * 12;

        // Wainscoting dark grime lower third
        if (v > 0.64) {
          r *= 0.62;
          g *= 0.64;
          bl *= 0.56;
        }
        // Chair rail molding stripe
        if (Math.abs(v - 0.64) < 0.015) {
          r *= 0.45;
          g *= 0.45;
          bl *= 0.4;
        }

        // Mold & leak streaks
        const mold = Math.max(0, bottomDamp * (0.45 + streak * 0.9) + topLeak * streak * 0.85);
        r *= 1 - mold * 0.68;
        g *= 1 - mold * 0.62;
        bl *= 1 - mold * 0.72;

        const idx = (y * size + x) * 4;
        img.data[idx] = Math.max(8, Math.min(255, r));
        img.data[idx + 1] = Math.max(8, Math.min(255, g));
        img.data[idx + 2] = Math.max(6, Math.min(255, bl));
        img.data[idx + 3] = 255;

        const bump = Math.max(0, Math.min(255, 110 + (n - 0.5) * 90 + (fine - 0.5) * 75 - mold * 45));
        bimg.data[idx] = bump;
        bimg.data[idx + 1] = bump;
        bimg.data[idx + 2] = bump;
        bimg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    bctx.putImageData(bimg, 0, 0);

    // Hairline plaster cracks
    ctx.strokeStyle = 'rgba(18, 16, 13, 0.52)';
    bctx.strokeStyle = 'rgba(20, 20, 20, 0.85)';
    for (let i = 0; i < 14; i++) {
      let cx = rng() * size;
      let cy = rng() * size;
      ctx.lineWidth = 0.7 + rng() * 1.1;
      bctx.lineWidth = ctx.lineWidth + 0.5;
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let s = 0; s < 8; s++) {
        cx += (rng() - 0.5) * 28;
        cy += rng() * 26;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
    }

    // Subtle vertical drip stains
    for (let i = 0; i < 24; i++) {
      const dx = rng() * size;
      const dy = rng() * size * 0.5;
      const len = 60 + rng() * 210;
      const grad = ctx.createLinearGradient(dx, dy, dx, dy + len);
      grad.addColorStop(0, 'rgba(22, 18, 12, 0.32)');
      grad.addColorStop(1, 'rgba(22, 18, 12, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(dx, dy, 1.5 + rng() * 3.5, len);
    }

    return new THREE.MeshStandardMaterial({
      map: configureTex(c, rx, ry, true),
      bumpMap: configureTex(b, rx, ry, false),
      bumpScale: 0.045,
      roughness: 0.88,
      metalness: 0.04,
    });
  }

  _buildPanelWall(rx, ry) {
    // Grimy dark olive-brown recessed corridor wall panels (matches reference menu corridor!)
    const size = 512;
    const c = makeCanvas(size, size);
    const b = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    const noise = createValueNoise2D(64, 202);

    const img = ctx.createImageData(size, size);
    const bimg = bctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = noise(u * 1.4, v * 1.4, 5);
        const streak = noise(u * 5, v * 0.5, 3);
        const grain = noise(u * 14, v * 3, 2);

        let r = 68 + (n - 0.5) * 34 + (grain - 0.5) * 14;
        let g = 65 + (n - 0.5) * 32 + (grain - 0.5) * 12;
        let bl = 48 + (n - 0.5) * 24 + (grain - 0.5) * 10;

        // Vertical wooden panel seams & bevel shadows
        const seamDist = Math.min((x % 128), 128 - (x % 128));
        let bevel = 0;
        if (seamDist < 4) {
          r *= 0.38;
          g *= 0.38;
          bl *= 0.35;
          bevel = -80;
        } else if (seamDist < 10) {
          r *= 0.78;
          g *= 0.78;
          bl *= 0.74;
          bevel = -25;
        }

        const damp = Math.pow(Math.max(0, (v - 0.55) / 0.45), 1.5) * (0.4 + streak * 0.8);
        r *= 1 - damp * 0.65;
        g *= 1 - damp * 0.62;
        bl *= 1 - damp * 0.65;

        const idx = (y * size + x) * 4;
        img.data[idx] = Math.max(6, Math.min(255, r));
        img.data[idx + 1] = Math.max(6, Math.min(255, g));
        img.data[idx + 2] = Math.max(5, Math.min(255, bl));
        img.data[idx + 3] = 255;

        const bv = Math.max(0, Math.min(255, 130 + (grain - 0.5) * 65 + bevel));
        bimg.data[idx] = bv;
        bimg.data[idx + 1] = bv;
        bimg.data[idx + 2] = bv;
        bimg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    bctx.putImageData(bimg, 0, 0);

    return new THREE.MeshStandardMaterial({
      map: configureTex(c, rx, ry, true),
      bumpMap: configureTex(b, rx, ry, false),
      bumpScale: 0.055,
      roughness: 0.84,
      metalness: 0.05,
    });
  }

  _buildFloorConcrete(rx, ry) {
    const size = 512;
    const c = makeCanvas(size, size);
    const r = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rctx = r.getContext('2d');
    const noise = createValueNoise2D(64, 303);
    const rng = mulberry32(889);

    const img = ctx.createImageData(size, size);
    const rimg = rctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = noise(u * 2, v * 2, 5);
        const puddle = noise(u * 1.1, v * 1.1, 3);
        const grit = noise(u * 16, v * 16, 2);

        const isWet = puddle > 0.62;
        const wetFactor = isWet ? Math.min(1, (puddle - 0.62) / 0.14) : 0;

        let base = 54 + (n - 0.5) * 28 + (grit - 0.5) * 16;
        // Concrete expansion joint grid
        if (x % 256 < 3 || y % 256 < 3) base *= 0.42;

        // Wet dark sheen patches
        base *= 1 - wetFactor * 0.36;

        const idx = (y * size + x) * 4;
        img.data[idx] = Math.max(8, Math.min(255, base * 1.04));
        img.data[idx + 1] = Math.max(8, Math.min(255, base * 1.0));
        img.data[idx + 2] = Math.max(8, Math.min(255, base * 0.92));
        img.data[idx + 3] = 255;

        // Roughness: dry concrete ~0.92 (235), wet puddles ~0.22 (56) so flashlight catches eerie reflections!
        const rough = Math.max(38, Math.min(248, 225 + (grit - 0.5) * 40 - wetFactor * 172));
        rimg.data[idx] = rough;
        rimg.data[idx + 1] = rough;
        rimg.data[idx + 2] = rough;
        rimg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    rctx.putImageData(rimg, 0, 0);

    // Scuffs and subtle grime rings
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(18, 15, 12, ${0.12 + rng() * 0.2})`;
      ctx.beginPath();
      ctx.ellipse(rng() * size, rng() * size, 12 + rng() * 44, 6 + rng() * 24, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    const roughTex = configureTex(r, rx, ry, false);
    return new THREE.MeshStandardMaterial({
      map: configureTex(c, rx, ry, true),
      roughnessMap: roughTex,
      bumpMap: roughTex,
      bumpScale: 0.032,
      roughness: 1.0,
      metalness: 0.08,
    });
  }

  _buildInfirmaryTile(rx, ry) {
    const size = 512;
    const c = makeCanvas(size, size);
    const b = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    const noise = createValueNoise2D(64, 404);
    const rng = mulberry32(409);

    ctx.fillStyle = '#20231e';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, 0, size, size);

    const tiles = 8;
    const step = size / tiles;
    for (let ty = 0; ty < tiles; ty++) {
      for (let tx = 0; tx < tiles; tx++) {
        const shade = (rng() - 0.5) * 16;
        const lower = ty >= 4;
        const r = (lower ? 72 : 106) + shade;
        const g = (lower ? 86 : 114) + shade;
        const bl = (lower ? 76 : 98) + shade;
        ctx.fillStyle = `rgb(${r | 0},${g | 0},${bl | 0})`;
        ctx.fillRect(tx * step + 2, ty * step + 2, step - 4, step - 4);

        bctx.fillStyle = `rgb(${(185 + shade) | 0},${(185 + shade) | 0},${(185 + shade) | 0})`;
        bctx.fillRect(tx * step + 2, ty * step + 2, step - 4, step - 4);

        // Occasional cracked/stained tile
        if (rng() < 0.22) {
          ctx.strokeStyle = 'rgba(20, 18, 16, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(tx * step + rng() * step, ty * step + 2);
          ctx.lineTo(tx * step + rng() * step, (ty + 1) * step - 2);
          ctx.stroke();
        }
      }
    }

    // Grime overlay
    const img = ctx.getImageData(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = noise(x / size * 2.5, y / size * 2.5, 4);
        const grime = Math.max(0, (n - 0.45) * 1.1) + Math.pow(y / size, 2.2) * 0.45;
        const idx = (y * size + x) * 4;
        img.data[idx] *= 1 - grime * 0.48;
        img.data[idx + 1] *= 1 - grime * 0.46;
        img.data[idx + 2] *= 1 - grime * 0.52;
      }
    }
    ctx.putImageData(img, 0, 0);

    return new THREE.MeshStandardMaterial({
      map: configureTex(c, rx, ry, true),
      bumpMap: configureTex(b, rx, ry, false),
      bumpScale: 0.04,
      roughness: 0.42,
      metalness: 0.08,
    });
  }

  _buildMorgueWall(rx, ry) {
    const size = 512;
    const c = makeCanvas(size, size);
    const b = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    const noise = createValueNoise2D(64, 505);

    const img = ctx.createImageData(size, size);
    const bimg = bctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const v = y / size;
        const n = noise(u * 2, v * 2, 5);
        const frost = noise(u * 6, v * 6, 3);
        // Cold morgue slate blue-grey damp concrete
        let r = 56 + (n - 0.5) * 28 + frost * 10;
        let g = 64 + (n - 0.5) * 28 + frost * 12;
        let bl = 72 + (n - 0.5) * 32 + frost * 15;
        if (x % 128 < 2 || y % 128 < 2) {
          r *= 0.45; g *= 0.45; bl *= 0.45;
        }
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.max(8, Math.min(255, r));
        img.data[idx + 1] = Math.max(8, Math.min(255, g));
        img.data[idx + 2] = Math.max(10, Math.min(255, bl));
        img.data[idx + 3] = 255;

        const bv = Math.max(0, Math.min(255, 128 + (n - 0.5) * 90));
        bimg.data[idx] = bv; bimg.data[idx + 1] = bv; bimg.data[idx + 2] = bv; bimg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    bctx.putImageData(bimg, 0, 0);

    return new THREE.MeshStandardMaterial({
      map: configureTex(c, rx, ry, true),
      bumpMap: configureTex(b, rx, ry, false),
      bumpScale: 0.035,
      roughness: 0.56,
      metalness: 0.14,
    });
  }

  _buildCeiling(rx, ry) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const noise = createValueNoise2D(32, 606);
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = noise(x / size * 2, y / size * 2, 4);
        let v = 42 + (n - 0.5) * 26;
        if (x % 128 < 2 || y % 128 < 2) v *= 0.52;
        const idx = (y * size + x) * 4;
        img.data[idx] = v * 1.04;
        img.data[idx + 1] = v * 0.98;
        img.data[idx + 2] = v * 0.88;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return new THREE.MeshStandardMaterial({
      map: configureTex(c, rx, ry, true),
      roughness: 0.94,
      metalness: 0.02,
    });
  }

  _buildWoodDoor() {
    const w = 256;
    const h = 512;
    const c = makeCanvas(w, h);
    const b = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    const noise = createValueNoise2D(64, 707);
    const rng = mulberry32(711);

    const img = ctx.createImageData(w, h);
    const bimg = bctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const grain = noise(x / w * 14, y / h * 1.5, 4);
        const grime = noise(x / w * 2, y / h * 2, 3);
        let r = 68 + (grain - 0.5) * 32 - grime * 18;
        let g = 50 + (grain - 0.5) * 24 - grime * 14;
        let bl = 36 + (grain - 0.5) * 18 - grime * 12;

        // Recessed upper and lower classic door panels
        const inUpper = x > 34 && x < w - 34 && y > 38 && y < 224;
        const inLower = x > 34 && x < w - 34 && y > 268 && y < h - 42;
        let bv = 140 + (grain - 0.5) * 50;
        if (inUpper || inLower) {
          r *= 0.82; g *= 0.82; bl *= 0.82;
          bv -= 42;
        }
        const idx = (y * w + x) * 4;
        img.data[idx] = Math.max(10, Math.min(255, r));
        img.data[idx + 1] = Math.max(8, Math.min(255, g));
        img.data[idx + 2] = Math.max(6, Math.min(255, bl));
        img.data[idx + 3] = 255;
        bimg.data[idx] = bv; bimg.data[idx + 1] = bv; bimg.data[idx + 2] = bv; bimg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    bctx.putImageData(bimg, 0, 0);

    // Panel borders
    ctx.strokeStyle = 'rgba(18, 12, 8, 0.75)';
    ctx.lineWidth = 4;
    ctx.strokeRect(34, 38, w - 68, 186);
    ctx.strokeRect(34, 268, w - 68, h - 310);

    // Subtle frantic scratch marks near the middle of the door
    ctx.strokeStyle = 'rgba(140, 114, 86, 0.32)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 16; i++) {
      const sx = 50 + rng() * 140;
      const sy = 150 + rng() * 130;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rng() - 0.5) * 14, sy + 24 + rng() * 38);
      ctx.stroke();
    }

    return new THREE.MeshStandardMaterial({
      map: configureTex(c, 1, 1, true),
      bumpMap: configureTex(b, 1, 1, false),
      bumpScale: 0.04,
      roughness: 0.78,
      metalness: 0.05,
    });
  }

  _buildDarkWood(rx, ry) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const noise = createValueNoise2D(32, 808);
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const g = noise(x / size * 10, y / size * 1.4, 4);
        const idx = (y * size + x) * 4;
        img.data[idx] = 52 + (g - 0.5) * 28;
        img.data[idx + 1] = 38 + (g - 0.5) * 20;
        img.data[idx + 2] = 27 + (g - 0.5) * 14;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return new THREE.MeshStandardMaterial({
      map: configureTex(c, rx, ry, true),
      roughness: 0.82,
      metalness: 0.04,
    });
  }

  _buildRustedMetal(rx, ry) {
    const size = 256;
    const c = makeCanvas(size, size);
    const b = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    const noise = createValueNoise2D(32, 909);
    const img = ctx.createImageData(size, size);
    const bimg = bctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = noise(x / size * 3, y / size * 3, 5);
        const rust = Math.max(0, (n - 0.44) * 2.1);
        const r = 46 + rust * 68;
        const g = 48 + rust * 26;
        const bl = 48 + rust * 8;
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.min(255, r);
        img.data[idx + 1] = Math.min(255, g);
        img.data[idx + 2] = Math.min(255, bl);
        img.data[idx + 3] = 255;
        const bv = Math.min(255, 110 + rust * 95);
        bimg.data[idx] = bv; bimg.data[idx + 1] = bv; bimg.data[idx + 2] = bv; bimg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    bctx.putImageData(bimg, 0, 0);

    return new THREE.MeshStandardMaterial({
      map: configureTex(c, rx, ry, true),
      bumpMap: configureTex(b, rx, ry, false),
      bumpScale: 0.035,
      roughness: 0.68,
      metalness: 0.56,
    });
  }

  _buildMorgueSteel(rx, ry) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const noise = createValueNoise2D(32, 1010);
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const brush = noise(x / size * 2, y / size * 18, 3);
        const blotch = noise(x / size * 2, y / size * 2, 3);
        const v = 104 + (brush - 0.5) * 28 - blotch * 26;
        const idx = (y * size + x) * 4;
        img.data[idx] = v * 0.94;
        img.data[idx + 1] = v * 0.99;
        img.data[idx + 2] = v * 1.04;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return new THREE.MeshStandardMaterial({
      map: configureTex(c, rx, ry, true),
      roughness: 0.34,
      metalness: 0.78,
    });
  }

  _buildMonsterSkin() {
    const size = 512;
    const c = makeCanvas(size, size);
    const b = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    const noise = createValueNoise2D(64, 666);
    const rng = mulberry32(669);
    const img = ctx.createImageData(size, size);
    const bimg = bctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const v = y / size;
        const n = noise(u * 4, v * 4, 5);
        const fine = noise(u * 14, v * 14, 3);
        const vein = Math.abs(noise(u * 9, v * 9, 3) - 0.5);
        const darkVein = vein < 0.036 ? 0.56 : 1.0;
        const bruise = Math.max(0, (noise(u * 3 + 0.3, v * 3, 3) - 0.58) * 1.9);

        // Cadaveric wet grey-ochre decayed skin with livor mortis bruises & dark veins
        let r = (138 + (n - 0.5) * 48 + (fine - 0.5) * 20) * darkVein;
        let g = (128 + (n - 0.5) * 44 + (fine - 0.5) * 18) * darkVein * (1 - bruise * 0.34);
        let bl = (118 + (n - 0.5) * 40 + (fine - 0.5) * 16) * darkVein * (1 - bruise * 0.16);

        // Coagulated dark dried blood streaks in lower texture regions
        if (v > 0.62 && n > 0.45) {
          const blood = Math.min(1, (v - 0.62) * 2.8 * (n - 0.4));
          r = r * (1 - blood * 0.55) + 52 * blood;
          g *= 1 - blood * 0.88;
          bl *= 1 - blood * 0.9;
        }

        const idx = (y * size + x) * 4;
        img.data[idx] = Math.max(8, Math.min(255, r));
        img.data[idx + 1] = Math.max(6, Math.min(255, g));
        img.data[idx + 2] = Math.max(6, Math.min(255, bl));
        img.data[idx + 3] = 255;

        const bv = Math.max(0, Math.min(255, 118 + (n - 0.5) * 115 + (fine - 0.5) * 60));
        bimg.data[idx] = bv; bimg.data[idx + 1] = bv; bimg.data[idx + 2] = bv; bimg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    bctx.putImageData(bimg, 0, 0);

    // Subtle dark dried blood smears & lacerations
    ctx.strokeStyle = 'rgba(54, 4, 4, 0.58)';
    for (let i = 0; i < 24; i++) {
      ctx.lineWidth = 1 + rng() * 3;
      const sx = rng() * size;
      const sy = rng() * size;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rng() - 0.5) * 22, sy + 18 + rng() * 55);
      ctx.stroke();
    }

    return new THREE.MeshStandardMaterial({
      map: configureTex(c, 1, 1, true),
      bumpMap: configureTex(b, 1, 1, false),
      bumpScale: 0.055,
      roughness: 0.38,
      metalness: 0.08,
    });
  }

  /**
   * High-resolution UV-mapped photorealistic horror face texture (1024x512 equirectangular
   * matching Three.js SphereGeometry UV layout where front face = u ~ 0.25, v ~ 0.5).
   * Paints sunken bruised eye cavities, necrotic skin pores, dark veins, dried tears of blood,
   * gaunt cheekbone shadows, skeletal nasal cavity, and bloody torn mouth edges!
   */
  createMonsterFaceMaterial() {
    const W = 1024;
    const H = 512;
    const c = makeCanvas(W, H);
    const b = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    const noise = createValueNoise2D(64, 1666);
    const rng = mulberry32(1999);

    // 1. Base cadaveric pale mottled rotting flesh with organic veins & pore bump
    const img = ctx.createImageData(W, H);
    const bimg = bctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const n = noise(u * 5, v * 3, 5);
        const pore = noise(u * 32, v * 20, 3);
        const vein = Math.abs(noise(u * 14, v * 9, 3) - 0.5);
        const vDark = vein < 0.028 ? 0.62 : 1.0;

        let r = (156 + (n - 0.5) * 44 + (pore - 0.5) * 20) * vDark;
        let g = (144 + (n - 0.5) * 40 + (pore - 0.5) * 18) * vDark;
        let bl = (130 + (n - 0.5) * 36 + (pore - 0.5) * 16) * vDark;

        // Darken scalp crown & neck underside organically
        if (v < 0.22) {
          const topFade = v / 0.22;
          r *= 0.35 + 0.65 * topFade;
          g *= 0.32 + 0.68 * topFade;
          bl *= 0.3 + 0.7 * topFade;
        }
        const idx = (y * W + x) * 4;
        img.data[idx] = Math.max(8, Math.min(255, r));
        img.data[idx + 1] = Math.max(6, Math.min(255, g));
        img.data[idx + 2] = Math.max(6, Math.min(255, bl));
        img.data[idx + 3] = 255;

        const bv = Math.max(0, Math.min(255, 128 + (n - 0.5) * 80 + (pore - 0.5) * 85));
        bimg.data[idx] = bv; bimg.data[idx + 1] = bv; bimg.data[idx + 2] = bv; bimg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    bctx.putImageData(bimg, 0, 0);

    // Front of SphereGeometry after rotateY(-PI/2) sits cleanly centered at u = 0.5 (x = 512)!
    const fx = W * 0.5;
    const fy = H * 0.5;

    // 2. Deep gaunt hollow cheek & temple shadows
    const shadeOval = (cx, cy, rx, ry, col, alpha) => {
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
      g.addColorStop(0, `rgba(${col}, ${alpha})`);
      g.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    // Deep bruised blackened eye sockets (smooth chiaroscuro shading, NO hard circle cutout!)
    shadeOval(fx - 46, fy - 24, 42, 34, '18, 8, 8', 0.92);
    shadeOval(fx + 46, fy - 24, 42, 34, '18, 8, 8', 0.92);
    shadeOval(fx - 46, fy - 24, 24, 18, '4, 1, 1', 0.98);
    shadeOval(fx + 46, fy - 24, 24, 18, '4, 1, 1', 0.98);

    // Gaunt hollow under-cheekbone shadows
    shadeOval(fx - 68, fy + 48, 34, 48, '26, 16, 14', 0.65);
    shadeOval(fx + 68, fy + 48, 34, 48, '26, 16, 14', 0.65);

    // Sunken bony nasal bridge & dark nostril hollows
    shadeOval(fx, fy + 16, 18, 22, '20, 8, 8', 0.78);
    shadeOval(fx - 7, fy + 24, 8, 10, '5, 1, 1', 0.95);
    shadeOval(fx + 7, fy + 24, 8, 10, '5, 1, 1', 0.95);

    // Torn dark bloody mouth & raw cracked lip trauma
    shadeOval(fx, fy + 76, 54, 46, '52, 4, 4', 0.85);
    shadeOval(fx, fy + 76, 36, 32, '8, 1, 1', 0.98);

    // Dark arterial blood weeping from sunken eye sockets & pouring down mouth/chin!
    for (let i = 0; i < 38; i++) {
      const fromEye = i < 16;
      const sx = fromEye
        ? (i % 2 === 0 ? fx - 46 : fx + 46) + (rng() - 0.5) * 34
        : fx + (rng() - 0.5) * 76;
      const sy = fromEye ? fy - 12 + rng() * 14 : fy + 68 + rng() * 24;
      const len = 34 + rng() * 115;
      const g = ctx.createLinearGradient(sx, sy, sx, sy + len);
      g.addColorStop(0, 'rgba(62, 3, 3, 0.86)');
      g.addColorStop(0.65, 'rgba(42, 2, 2, 0.62)');
      g.addColorStop(1, 'rgba(28, 1, 1, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5 + rng() * 4.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + (rng() - 0.5) * 14, sy + len * 0.5, sx + (rng() - 0.5) * 10, sy + len);
      ctx.stroke();
    }

    // Fine forehead wrinkles & gaunt facial creases on bump map
    bctx.strokeStyle = 'rgba(30, 30, 30, 0.72)';
    for (let r = 0; r < 5; r++) {
      bctx.lineWidth = 2.2;
      bctx.beginPath();
      bctx.moveTo(fx - 72, fy - 76 + r * 9);
      bctx.quadraticCurveTo(fx, fy - 82 + r * 9, fx + 72, fy - 76 + r * 9);
      bctx.stroke();
    }

    return new THREE.MeshStandardMaterial({
      map: configureTex(c, 1, 1, true),
      bumpMap: configureTex(b, 1, 1, false),
      bumpScale: 0.045,
      roughness: 0.34,
      metalness: 0.06,
    });
  }

  _buildMonsterRag() {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const noise = createValueNoise2D(32, 667);
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = noise(x / size * 6, y / size * 6, 4);
        const v = 18 + n * 24;
        const idx = (y * size + x) * 4;
        img.data[idx] = v * 1.05;
        img.data[idx + 1] = v * 0.96;
        img.data[idx + 2] = v * 0.92;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return new THREE.MeshStandardMaterial({
      map: configureTex(c, 1, 1, true),
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
  }

  createGlowSpriteTexture(innerColor = 'rgba(255, 224, 155, 1)', midColor = 'rgba(255, 148, 42, 0.42)') {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.28, midColor);
    grad.addColorStop(0.65, 'rgba(220, 92, 18, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createDustParticleTexture() {
    const c = makeCanvas(64, 64);
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 232, 185, 0.95)');
    grad.addColorStop(0.35, 'rgba(248, 178, 92, 0.45)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createWallDecal(textLines, bloodTint = false) {
    const c = makeCanvas(512, 256);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 256);
    const rng = mulberry32(textLines.join('').length * 37);

    // Scratch / grime smear background
    ctx.fillStyle = bloodTint ? 'rgba(62, 10, 8, 0.24)' : 'rgba(18, 14, 10, 0.28)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.ellipse(256 + (rng() - 0.5) * 260, 128 + (rng() - 0.5) * 110, 30 + rng() * 60, 12 + rng() * 34, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = bloodTint ? 'rgba(98, 14, 11, 0.86)' : 'rgba(205, 194, 170, 0.42)';
    ctx.font = '700 38px "Special Elite", "Courier New", monospace';
    textLines.forEach((line, idx) => {
      ctx.save();
      ctx.translate(256 + (rng() - 0.5) * 10, 88 + idx * 58);
      ctx.rotate((rng() - 0.5) * 0.06);
      ctx.fillText(line, 0, 0);
      ctx.restore();
    });

    // Drips
    if (bloodTint) {
      ctx.strokeStyle = 'rgba(78, 10, 8, 0.6)';
      for (let i = 0; i < 16; i++) {
        const x = 80 + rng() * 352;
        const y = 90 + rng() * 70;
        ctx.lineWidth = 1.5 + rng() * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 3, y + 30 + rng() * 75);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
  }

  createCreepyPortrait(seed = 1) {
    const c = makeCanvas(256, 320);
    const ctx = c.getContext('2d');
    const rng = mulberry32(seed * 99);

    // Aged dark oil background
    const bg = ctx.createRadialGradient(128, 130, 18, 128, 160, 180);
    bg.addColorStop(0, '#3a3226');
    bg.addColorStop(1, '#100d0a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 320);

    // Dark coat shoulders
    ctx.fillStyle = '#0c0a09';
    ctx.beginPath();
    ctx.ellipse(128, 290, 96, 86, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Pale faded elongated face
    const face = ctx.createRadialGradient(124, 128, 8, 128, 132, 54);
    face.addColorStop(0, '#9e9078');
    face.addColorStop(0.75, '#594f40');
    face.addColorStop(1, 'rgba(18, 14, 10, 0)');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.ellipse(128, 132, 42, 56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hollow black smudged eyes (unsettling, subtle)
    ctx.fillStyle = '#070505';
    ctx.beginPath();
    ctx.ellipse(110, 124, 9, 6, -0.1, 0, Math.PI * 2);
    ctx.ellipse(146, 124, 9, 6, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Dark vertical scratches over eyes
    ctx.strokeStyle = 'rgba(12, 8, 6, 0.72)';
    for (let i = 0; i < 12; i++) {
      ctx.lineWidth = 1 + rng() * 1.5;
      ctx.beginPath();
      const sx = 90 + rng() * 76;
      ctx.moveTo(sx, 95 + rng() * 20);
      ctx.lineTo(sx + (rng() - 0.5) * 10, 155 + rng() * 40);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.05,
    });
  }

  /**
   * Realistic glossy wet arterial blood pool (floor decal).
   * Deep coagulated dark crimson core with wet translucent edges & specular sheen.
   */
  createBloodPoolMaterial(seed = 1) {
    const size = 512;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rng = mulberry32(seed * 733);
    ctx.clearRect(0, 0, size, size);

    // Organic lobed main puddle
    const cx = 256;
    const cy = 256;
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      const lobes = 22;
      const baseR = layer === 0 ? 155 : layer === 1 ? 118 : 74;
      for (let i = 0; i <= lobes; i++) {
        const a = (i / lobes) * Math.PI * 2;
        const wob = 0.65 + 0.35 * Math.sin(a * 3 + seed) + (rng() - 0.5) * 0.34;
        const r = baseR * wob;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, baseR * 1.15);
      if (layer === 0) {
        g.addColorStop(0, 'rgba(68, 4, 4, 0.94)');
        g.addColorStop(0.7, 'rgba(92, 7, 6, 0.85)');
        g.addColorStop(1, 'rgba(54, 3, 3, 0)');
      } else if (layer === 1) {
        g.addColorStop(0, 'rgba(42, 2, 2, 0.96)');
        g.addColorStop(1, 'rgba(72, 5, 5, 0.15)');
      } else {
        g.addColorStop(0, 'rgba(22, 1, 1, 0.98)');
        g.addColorStop(1, 'rgba(44, 3, 3, 0)');
      }
      ctx.fillStyle = g;
      ctx.fill();
    }

    // Satellite arterial droplets around pool
    for (let i = 0; i < 46; i++) {
      const a = rng() * Math.PI * 2;
      const dist = 120 + rng() * 125;
      const rx = 2 + rng() * 11;
      const ry = rx * (0.6 + rng() * 0.9);
      ctx.fillStyle = `rgba(${42 + Math.floor(rng() * 44)}, 3, 3, ${0.55 + rng() * 0.4})`;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, rx, ry, a, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.12,
      metalness: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }

  /**
   * Gruesome smeared blood drag trail on concrete floor (body dragged into shadows).
   */
  createBloodDragTrailMaterial(seed = 2) {
    const w = 256;
    const h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rng = mulberry32(seed * 911);
    ctx.clearRect(0, 0, w, h);

    // Parallel smeared drag bands with fading streakiness
    for (let s = 0; s < 26; s++) {
      const sx = 64 + rng() * 128;
      const grad = ctx.createLinearGradient(sx, 10, sx, h - 10);
      grad.addColorStop(0, 'rgba(65, 4, 4, 0)');
      grad.addColorStop(0.18, `rgba(${56 + Math.floor(rng() * 34)}, 4, 4, ${0.28 + rng() * 0.45})`);
      grad.addColorStop(0.75, `rgba(42, 3, 3, ${0.22 + rng() * 0.35})`);
      grad.addColorStop(1, 'rgba(35, 2, 2, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4 + rng() * 18;
      ctx.beginPath();
      ctx.moveTo(sx, 12);
      ctx.bezierCurveTo(
        sx + (rng() - 0.5) * 28,
        h * 0.35,
        sx + (rng() - 0.5) * 28,
        h * 0.68,
        sx + (rng() - 0.5) * 18,
        h - 12
      );
      ctx.stroke();
    }

    // Stray bloody droplets beside trail
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = `rgba(68, 4, 4, ${0.4 + rng() * 0.45})`;
      ctx.beginPath();
      ctx.arc(30 + rng() * 196, 20 + rng() * (h - 40), 1.5 + rng() * 5, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.18,
      metalness: 0.06,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }

  /**
   * Realistic smeared bloody handprint sliding down a wall or steel door.
   */
  createBloodHandprintMaterial(seed = 3) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rng = mulberry32(seed * 317);
    ctx.clearRect(0, 0, size, size);

    // Palm smear sliding downward
    const palmGrad = ctx.createLinearGradient(128, 95, 128, 225);
    palmGrad.addColorStop(0, 'rgba(72, 5, 5, 0.92)');
    palmGrad.addColorStop(0.55, 'rgba(54, 4, 4, 0.62)');
    palmGrad.addColorStop(1, 'rgba(42, 3, 3, 0)');
    ctx.fillStyle = palmGrad;
    ctx.beginPath();
    ctx.ellipse(128, 148, 34, 46, 0.04, 0, Math.PI * 2);
    ctx.fill();

    // Five desperate fingers smearing downward
    const fingers = [
      { x: 86, y: 122, len: 52, w: 11, rot: -0.32 },
      { x: 103, y: 78, len: 74, w: 12, rot: -0.1 },
      { x: 124, y: 66, len: 84, w: 13, rot: -0.02 },
      { x: 144, y: 74, len: 78, w: 12, rot: 0.08 },
      { x: 162, y: 92, len: 64, w: 10, rot: 0.2 },
    ];

    for (const f of fingers) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      const fg = ctx.createLinearGradient(0, 0, 0, f.len + 65);
      fg.addColorStop(0, 'rgba(84, 6, 5, 0.92)');
      fg.addColorStop(0.5, 'rgba(62, 4, 4, 0.72)');
      fg.addColorStop(1, 'rgba(45, 3, 3, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.roundRect(-f.w / 2, 0, f.w, f.len + 50, f.w / 2);
      ctx.fill();
      ctx.restore();
    }

    // Gravity drips running off palm
    for (let i = 0; i < 9; i++) {
      const dx = 92 + rng() * 72;
      const dy = 135 + rng() * 40;
      const dl = 35 + rng() * 78;
      ctx.strokeStyle = 'rgba(58, 3, 3, 0.78)';
      ctx.lineWidth = 1.6 + rng() * 2.4;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + (rng() - 0.5) * 3, dy + dl);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.16,
      metalness: 0.06,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }

  /**
   * High-velocity arterial wall blood splatter with long dark gravity drips.
   */
  createBloodSplatterWallMaterial(seed = 4) {
    const size = 512;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rng = mulberry32(seed * 521);
    ctx.clearRect(0, 0, size, size);

    const cx = 240 + (rng() - 0.5) * 80;
    const cy = 190 + (rng() - 0.5) * 60;

    // Impact core blotch
    const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, 96);
    core.addColorStop(0, 'rgba(46, 2, 2, 0.96)');
    core.addColorStop(0.55, 'rgba(84, 6, 5, 0.82)');
    core.addColorStop(1, 'rgba(60, 3, 3, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 96, 0, Math.PI * 2);
    ctx.fill();

    // Directional radial spray streaks
    for (let i = 0; i < 120; i++) {
      const a = rng() * Math.PI * 2;
      const dist = 16 + Math.pow(rng(), 0.75) * 210;
      const x = cx + Math.cos(a) * dist;
      const y = cy + Math.sin(a) * dist;
      const r = 1.2 + Math.pow(1 - dist / 230, 1.5) * 9.5 * rng();
      ctx.fillStyle = `rgba(${45 + Math.floor(rng() * 52)}, 4, 4, ${0.52 + rng() * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 2.1, r * 0.75, a, 0, Math.PI * 2);
      ctx.fill();

      // Long dripping rivulets running down the wall from heavier splatters
      if (r > 3.2 && rng() < 0.48) {
        const dripLen = 55 + rng() * 210;
        const dg = ctx.createLinearGradient(x, y, x, y + dripLen);
        dg.addColorStop(0, 'rgba(66, 4, 4, 0.88)');
        dg.addColorStop(0.75, 'rgba(44, 2, 2, 0.76)');
        dg.addColorStop(1, 'rgba(30, 1, 1, 0.9)');
        ctx.strokeStyle = dg;
        ctx.lineWidth = Math.max(1.4, r * 0.42);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 4, y + dripLen);
        ctx.stroke();
        // Heavy teardrop bead at bottom of drip
        ctx.fillStyle = 'rgba(38, 2, 2, 0.92)';
        ctx.beginPath();
        ctx.arc(x, y + dripLen, Math.max(1.8, r * 0.34), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.14,
      metalness: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }
}
