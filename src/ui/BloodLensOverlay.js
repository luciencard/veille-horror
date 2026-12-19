/**
 * Photorealistic Cinema Splatter-Physics Blood Lens Overlay (2D High-DPI Canvas).
 * Zero cartoon ovals or flat paint bars: uses hundreds of fine directional arterial
 * spray droplets, feathered translucent dark crimson organic impacts, and thin
 * realistic meandering gravity rivulets running down the camera glass!
 */

export class BloodLensOverlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.active = false;
    this.opacity = 1;
    this.fadingOut = false;
    this.elapsed = 0;

    this.mist = [];
    this.impacts = [];
    this.rivulets = [];
    this.resize(this.width, this.height);
  }

  resize(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clear() {
    this.active = false;
    this.fadingOut = false;
    this.opacity = 1;
    this.mist = [];
    this.impacts = [];
    this.rivulets = [];
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.canvas.style.opacity = '1';
  }

  triggerHeadExplosionSplatter() {
    this.clear();
    this.active = true;
    this.elapsed = 0;
    this.opacity = 1;
    this.fadingOut = false;
    this.canvas.style.opacity = '1';

    const W = this.width;
    const H = this.height;
    const cx = W * 0.5;
    const cy = H * 0.45;

    // 1. 420 fine high-velocity directional arterial micro-spray flecks radiating from impact
    for (let i = 0; i < 420; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.pow(Math.random(), 0.72) * Math.max(W, H) * 0.72;
      this.mist.push({
        x: cx + Math.cos(ang) * dist,
        y: cy + Math.sin(ang) * dist * 0.88,
        rx: 1.0 + Math.random() * 4.5,
        ry: 0.7 + Math.random() * 2.2,
        angle: ang,
        alpha: 0.35 + Math.random() * 0.55,
        delay: Math.random() * 0.09,
        dark: Math.random(),
      });
    }

    // 2. 64 organic jagged feathered blood impact blotches (real radial star-burst splatter)
    for (let i = 0; i < 64; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.pow(Math.random(), 0.85) * Math.max(W, H) * 0.58;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist * 0.84;
      const r = 8 + Math.pow(Math.random(), 2.2) * 46;

      // Irregular spiky splatter contour
      const pts = [];
      const count = 18;
      for (let k = 0; k < count; k++) {
        const spike = Math.random() < 0.28 ? 1.25 + Math.random() * 0.75 : 0.65 + Math.random() * 0.45;
        pts.push(spike);
      }

      this.impacts.push({
        x,
        y,
        r,
        pts,
        angle: ang,
        stretch: 1.0 + Math.random() * 0.55,
        delay: Math.random() * 0.14,
        scale: 0.2,
        alpha: 0.58 + Math.random() * 0.34,
      });

      // Spawn thin, realistic viscous gravity rivulets dripping from heavier splatters!
      if (r > 13 && Math.random() < 0.82) {
        const drips = r > 28 ? 2 : 1;
        for (let d = 0; d < drips; d++) {
          this._spawnRivulet(
            x + (Math.random() - 0.5) * r * 0.9,
            y + r * 0.25,
            1.6 + Math.random() * 4.8,
            65 + Math.random() * 210
          );
        }
      }
    }

    // 3. Organic irregular blood runoff streams oozing down from top bezel (thin varied widths, NOT uniform bars!)
    for (let i = 0; i < 36; i++) {
      this._spawnRivulet(
        Math.random() * W,
        -6,
        1.8 + Math.pow(Math.random(), 1.8) * 7.2,
        80 + Math.random() * 260,
        0.05 + Math.random() * 0.45
      );
    }
  }

  _spawnRivulet(x, y, width, speed, delay = 0.08 + Math.random() * 0.25) {
    this.rivulets.push({
      points: [{ x, y, w: width }],
      x,
      y,
      baseW: width,
      speed,
      vx: (Math.random() - 0.5) * 18,
      traveled: 0,
      maxDist: this.height * (0.32 + Math.random() * 0.85),
      delay,
      dark: Math.random(),
    });
  }

  startFadeOut() {
    this.fadingOut = true;
  }

  update(dt) {
    if (!this.active) return;
    this.elapsed += dt;

    if (this.fadingOut) {
      this.opacity = Math.max(0, this.opacity - dt * 0.38);
      this.canvas.style.opacity = String(this.opacity);
      if (this.opacity <= 0.005) {
        this.clear();
        return;
      }
    }

    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.clearRect(0, 0, W, H);

    // Subtle organic blurred arterial mist veil fading after blast
    const veilAlpha = Math.max(0.05, 0.48 * Math.exp(-this.elapsed * 0.52));
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.08, W * 0.5, H * 0.5, W * 0.78);
    bg.addColorStop(0, `rgba(76, 4, 4, ${veilAlpha})`);
    bg.addColorStop(0.65, `rgba(42, 2, 2, ${veilAlpha * 0.85})`);
    bg.addColorStop(1, `rgba(18, 0, 0, ${veilAlpha * 1.15})`);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 1. Directional arterial micro-spray flecks
    for (const m of this.mist) {
      if (this.elapsed < m.delay) continue;
      const red = Math.floor(48 + m.dark * 56);
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.fillStyle = `rgba(${red}, 3, 3, ${m.alpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, m.rx, m.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Jagged feathered blood impacts (realistic translucent coagulated dark crimson, NO cartoon ovals!)
    for (const imp of this.impacts) {
      if (this.elapsed < imp.delay) continue;
      imp.scale = Math.min(1, imp.scale + dt * 13);
      imp.y += dt * (1.2 + imp.r * 0.14);

      const r = imp.r * imp.scale;
      ctx.save();
      ctx.translate(imp.x, imp.y);
      ctx.rotate(imp.angle);
      ctx.scale(imp.stretch, 1);

      const grad = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r * 1.45);
      grad.addColorStop(0, `rgba(38, 1, 1, ${imp.alpha})`);
      grad.addColorStop(0.55, `rgba(74, 4, 4, ${imp.alpha * 0.88})`);
      grad.addColorStop(0.85, `rgba(98, 7, 6, ${imp.alpha * 0.45})`);
      grad.addColorStop(1, 'rgba(42, 2, 2, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      const n = imp.pts.length;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rad = r * imp.pts[i % n];
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Organic meandering thin-to-bulge liquid blood rivulets flowing down the glass!
    for (const rv of this.rivulets) {
      if (this.elapsed < rv.delay) continue;
      if (rv.traveled < rv.maxDist && rv.y < H + 30) {
        // Real liquid gravity hesitations & micro-wiggles on glass
        const surge = 0.65 + 0.55 * Math.sin(this.elapsed * 4.5 + rv.baseW * 3);
        const dy = rv.speed * surge * dt;
        rv.vx += (Math.random() - 0.5) * 65 * dt;
        rv.vx *= 0.86;
        rv.x += rv.vx * dt;
        rv.y += dy;
        rv.traveled += dy;
        rv.speed = Math.max(18, rv.speed * 0.994);

        const last = rv.points[rv.points.length - 1];
        if (Math.hypot(rv.x - last.x, rv.y - last.y) > 5) {
          const taper = Math.max(0.38, 1.0 - (rv.traveled / rv.maxDist) * 0.48);
          rv.points.push({ x: rv.x, y: rv.y, w: rv.baseW * taper });
        }
      }

      if (rv.points.length < 2) continue;

      const red = Math.floor(54 + rv.dark * 44);
      // Draw tapered wet path segments
      for (let i = 1; i < rv.points.length; i++) {
        const p0 = rv.points[i - 1];
        const p1 = rv.points[i];
        ctx.strokeStyle = `rgba(${red}, 3, 3, 0.84)`;
        ctx.lineWidth = p1.w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      // Subtle glossy wet droplet bead at the leading tip
      const tip = rv.points[rv.points.length - 1];
      const br = Math.max(1.8, tip.w * 0.92);
      const tg = ctx.createRadialGradient(tip.x - br * 0.25, tip.y - br * 0.2, 0.4, tip.x, tip.y, br * 1.4);
      tg.addColorStop(0, 'rgba(138, 12, 10, 0.92)');
      tg.addColorStop(0.55, 'rgba(54, 2, 2, 0.95)');
      tg.addColorStop(1, 'rgba(24, 0, 0, 0.82)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.ellipse(tip.x, tip.y + br * 0.2, br * 0.88, br * 1.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
