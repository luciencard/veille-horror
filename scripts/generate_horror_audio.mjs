/**
 * Offline Cinema Horror Audio & Soundtrack Studio Generator.
 * Synthesizes master-quality 16-bit Stereo WAV soundtrack & visceral horror SFX
 * into public/audio/ for both Web (Firebase) and Windows Desktop (.exe):
 *  - trailer_score.wav   (20.5s full synchronized PXR GAME intro + trailer + shriek + head explosion + blood pour)
 *  - menu_theme.wav      (22s brooding dark horror cello/piano/waterphone loop)
 *  - ambient_pavillon.wav (20s oppressive subterranean horror drone + metallic groans)
 *  - monster_scream.wav  (2.4s formant-filtered demonic shriek + sub slam)
 *  - gore_explode.wav    (2.8s wet cranial pop + visceral explosion + thick blood splatters)
 */

import fs from 'fs';
import path from 'path';

const SR = 44100;
const OUT_DIR = path.resolve(process.cwd(), 'public', 'audio');
fs.mkdirSync(OUT_DIR, { recursive: true });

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

function makeStereo(sec) {
  const len = Math.floor(sec * SR);
  return { L: new Float32Array(len), R: new Float32Array(len), len };
}

function softClip(x) {
  return Math.tanh(x * 1.15);
}

// Simple resonant biquad bandpass/lowpass filter applied in-place
function applyFilter(buf, type, freqFn, Q = 1.5) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const out = new Float32Array(buf.length);
  for (let i = 0; i < buf.length; i++) {
    const f = Math.max(25, Math.min(SR * 0.44, typeof freqFn === 'function' ? freqFn(i / SR) : freqFn));
    const w0 = (2 * Math.PI * f) / SR;
    const cos = Math.cos(w0);
    const sin = Math.sin(w0);
    const alpha = sin / (2 * Q);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') {
      b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
    } else if (type === 'hp') {
      b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
    } else {
      b0 = alpha; b1 = 0; b2 = -alpha;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
    }
    const x0 = buf[i];
    const y0 = (b0 / a0) * x0 + (b1 / a0) * x1 + (b2 / a0) * x2 - (a1 / a0) * y1 - (a2 / a0) * y2;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
    out[i] = y0;
  }
  return out;
}

// Rich hall/corridor feedback delay reverb for realistic cinema depth
function addCorridorReverb(stereo, wet = 0.32) {
  const { L, R, len } = stereo;
  const delaysL = [1487, 2399, 3671, 5231, 7919];
  const delaysR = [1553, 2503, 3803, 5417, 8111];
  const fb = 0.44;
  const wetL = new Float32Array(len);
  const wetR = new Float32Array(len);

  for (let d = 0; d < delaysL.length; d++) {
    const dl = delaysL[d];
    const dr = delaysR[d];
    const tmpL = new Float32Array(len);
    const tmpR = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const prevL = i >= dl ? tmpL[i - dl] : 0;
      const prevR = i >= dr ? tmpR[i - dr] : 0;
      tmpL[i] = L[i] * 0.22 + prevL * fb;
      tmpR[i] = R[i] * 0.22 + prevR * fb;
      wetL[i] += tmpL[i];
      wetR[i] += tmpR[i];
    }
  }

  for (let i = 0; i < len; i++) {
    L[i] = L[i] * (1 - wet * 0.45) + wetL[i] * wet;
    R[i] = R[i] * (1 - wet * 0.45) + wetR[i] * wet;
  }
}

function writeWav(filename, stereo) {
  const { L, R, len } = stereo;
  // Peak normalize safely to -0.8dB
  let peak = 0.001;
  for (let i = 0; i < len; i++) {
    const a = Math.abs(softClip(L[i]));
    const b = Math.abs(softClip(R[i]));
    if (a > peak) peak = a;
    if (b > peak) peak = b;
  }
  const scale = 0.91 / peak;

  const dataBytes = len * 4; // 2 channels * 16-bit
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // Stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  let off = 44;
  for (let i = 0; i < len; i++) {
    const sL = Math.max(-1, Math.min(1, softClip(L[i]) * scale));
    const sR = Math.max(-1, Math.min(1, softClip(R[i]) * scale));
    buf.writeInt16LE(Math.round(sL * 32767), off);
    buf.writeInt16LE(Math.round(sR * 32767), off + 2);
    off += 4;
  }

  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, buf);
  console.log(`Generated ${filename} (${(buf.length / 1024).toFixed(1)} KB)`);
}

// Helper: Layer a demonic screeching monster scream into stereo buffer at startTime
function mixMonsterScream(stereo, startTime, duration, amp = 1.0, seed = 666) {
  const rng = mulberry32(seed);
  const startIdx = Math.floor(startTime * SR);
  const n = Math.floor(duration * SR);
  const raw = new Float32Array(n);

  let p1 = 0, p2 = 0, p3 = 0, p4 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const u = t / duration;
    const env = Math.min(1, t / 0.045) * Math.pow(1 - u, 0.55);

    // Erratic ragged vocal-cord FM modulation
    const rasp = Math.sin(2 * Math.PI * (38 + 26 * Math.sin(t * 17)) * t) * 75;
    const f1 = 310 + 185 * Math.sin(u * Math.PI) + rasp;
    const f2 = 640 + 340 * Math.pow(1 - u, 0.7) + rasp * 1.4;
    const f3 = 1180 + 480 * Math.sin(u * Math.PI * 1.2) - rasp * 0.9;
    const fSub = 78 * Math.pow(0.42, u);

    p1 += (2 * Math.PI * f1) / SR;
    p2 += (2 * Math.PI * f2) / SR;
    p3 += (2 * Math.PI * f3) / SR;
    p4 += (2 * Math.PI * fSub) / SR;

    // Saw-like harsh glottal pulse + tearing breath noise
    const glottal =
      Math.tanh(Math.sin(p1) * 3.4) * 0.42 +
      Math.tanh(Math.sin(p2) * 4.0) * 0.34 +
      Math.sin(p3) * 0.22 +
      (rng() * 2 - 1) * 0.45;

    const subHit = Math.sin(p4) * Math.exp(-t * 3.2) * 0.95;
    raw[i] = (glottal * 0.85 + subHit) * env;
  }

  // Dual vocal-tract formant bands (gives haunting organic throat scream instead of synth beep!)
  const fLow = applyFilter(raw, 'bp', (t) => 780 + 340 * Math.sin(t * 5), 2.4);
  const fHigh = applyFilter(raw, 'bp', (t) => 2250 - 650 * (t / duration), 2.8);

  for (let i = 0; i < n; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= stereo.len) continue;
    const s = (raw[i] * 0.38 + fLow[i] * 1.15 + fHigh[i] * 0.95) * amp;
    const widen = Math.sin(i * 0.004) * 0.14;
    stereo.L[idx] += s * (1 + widen);
    stereo.R[idx] += s * (1 - widen);
  }
}

// Helper: Layer realistic cranial crack + visceral wet head explosion + blood splash/drips!
function mixHeadExplosionAndBlood(stereo, startTime, duration = 4.2, amp = 1.0, seed = 919) {
  const rng = mulberry32(seed);
  const startIdx = Math.floor(startTime * SR);
  const n = Math.floor(duration * SR);
  const crackBuf = new Float32Array(n);
  const goreBuf = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    // 1. Sharp bone crack & explosive pressure pop (0.00s - 0.16s)
    if (t < 0.25) {
      const popEnv = Math.exp(-t * 28);
      const subPop = Math.sin(2 * Math.PI * (120 * Math.exp(-t * 14) + 28) * t) * Math.exp(-t * 9);
      const crackNoise = (rng() * 2 - 1) * popEnv * (t < 0.03 ? 1.8 : 0.7);
      crackBuf[i] = subPop * 1.35 + crackNoise;
    }

    // 2. Wet visceral splatter burst (0.04s - 0.85s)
    if (t >= 0.03 && t < 1.15) {
      const lt = t - 0.03;
      const wetEnv = Math.min(1, lt / 0.03) * Math.exp(-lt * 4.2);
      // Modulated liquid bubbling/tearing texture
      const squelch = 0.5 + 0.5 * Math.sin(2 * Math.PI * (24 + lt * 35) * lt);
      goreBuf[i] += (rng() * 2 - 1) * wetEnv * (0.55 + squelch * 0.75);
    }

    // 3. Heavy wet liquid pouring & dripping on glass/floor (0.25s - 4.0s)
    if (t >= 0.25) {
      const pt = t - 0.25;
      const pourEnv = Math.exp(-pt * 0.75);
      goreBuf[i] += (rng() * 2 - 1) * pourEnv * 0.24;
    }
  }

  // Add discrete crisp wet blood plops/splats hitting the camera lens & concrete floor
  for (let d = 0; d < 42; d++) {
    const dt = 0.14 + Math.pow(rng(), 1.35) * (duration - 0.5);
    const dIdx = Math.floor(dt * SR);
    const freq0 = 280 + rng() * 680;
    const lenD = Math.floor((0.045 + rng() * 0.06) * SR);
    const pan = rng() * 2 - 1;
    const dAmp = (0.14 + rng() * 0.26) * Math.exp(-dt * 0.35);
    for (let j = 0; j < lenD; j++) {
      const idx = startIdx + dIdx + j;
      if (idx < 0 || idx >= stereo.len) continue;
      const jt = j / SR;
      const f = freq0 * (1 + jt * 14); // upward liquid droplet chirp
      const val = Math.sin(2 * Math.PI * f * jt) * Math.exp(-jt * 48) * dAmp * amp;
      stereo.L[idx] += val * (0.65 - pan * 0.35);
      stereo.R[idx] += val * (0.65 + pan * 0.35);
    }
  }

  // Bandpass filter gore bursts for sickening thick wet viscosity
  const wetMid = applyFilter(goreBuf, 'bp', (t) => 950 - Math.min(550, t * 180), 1.8);
  const wetHigh = applyFilter(goreBuf, 'hp', 2200, 1.2);
  const crackLow = applyFilter(crackBuf, 'lp', 2800, 0.9);

  for (let i = 0; i < n; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= stereo.len) continue;
    const t = i / SR;
    // Eerie high-pitched shock tinnitus ring fading gently after explosion
    const ring = t > 0.1 ? Math.sin(2 * Math.PI * 3920 * t) * Math.exp(-(t - 0.1) * 1.15) * 0.045 : 0;
    const s = (crackLow[i] * 1.15 + wetMid[i] * 1.25 + wetHigh[i] * 0.38 + ring) * amp;
    stereo.L[idx] += s;
    stereo.R[idx] += s;
  }
}

// ============================================================================
// 1. FULL SYNCHRONIZED TRAILER SCORE (20.5 seconds)
//    0.0-3.5s: PXR GAME PRESENTS
//    3.5-13.5s: Live 3D Horror Trailer Montage (pulsing horror drums, dissonant strings, slams)
//    13.5-15.8s: THE JUMPSCARE SHRIEK
//    15.8-20.2s: HEAD EXPLOSION + FLOWING REALISTIC BLOOD CASCADE
// ============================================================================
function buildTrailerScore() {
  const st = makeStereo(20.5);
  const rng = mulberry32(1987);
  const { L, R, len } = st;

  // Bed: Ominous deep contrabass drone + rising bowed metallic dread (0s -> 13.4s)
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    if (t < 13.45) {
      const swell = Math.min(1, t / 2.2) * (t > 12.6 ? Math.max(0, 1 - (t - 12.6) / 0.85) : 1);
      const tension = Math.max(0, Math.min(1, (t - 3.2) / 9.5));

      // Dark D1 + Eb1 minor second contrabass growl
      const sub =
        Math.sin(2 * Math.PI * 36.71 * t) * 0.42 +
        Math.sin(2 * Math.PI * 38.89 * t) * (0.14 + tension * 0.28) +
        Math.tanh(Math.sin(2 * Math.PI * 73.42 * t) * (1.2 + tension * 2.2)) * 0.15;

      // Eerie rising waterphone / horror violin riser (7s -> 13.1s)
      let riser = 0;
      if (t > 5.5 && t < 13.2) {
        const ru = (t - 5.5) / 7.7;
        const rf = 240 * Math.pow(4.2, ru);
        riser = (Math.sin(2 * Math.PI * rf * t) * 0.5 + Math.sin(2 * Math.PI * (rf * 1.045) * t) * 0.5) * ru * ru * 0.28;
      }

      // Cold film hiss
      const hiss = (rng() * 2 - 1) * 0.025;
      L[i] += (sub + riser + hiss) * swell * 0.72;
      R[i] += (sub + riser * 0.94 - hiss) * swell * 0.72;
    } else if (t > 16.2) {
      // Hollow post-explosion dark cold drone fading smoothly into Main Menu
      const tail = Math.min(1, (t - 16.2) / 1.2) * Math.max(0, 1 - (t - 18.8) / 1.7);
      const low = Math.sin(2 * Math.PI * 41.2 * t) * 0.24;
      L[i] += low * tail;
      R[i] += low * tail;
    }
  }

  // Trailer cinematic horror hits / accelerating heartbeat booms on every montage cut!
  const hits = [0.15, 3.5, 5.8, 7.6, 9.1, 10.3, 11.2, 11.9, 12.45];
  hits.forEach((ht, idx) => {
    const startIdx = Math.floor(ht * SR);
    const dur = idx < 2 ? 1.4 : 0.75;
    const hn = Math.floor(dur * SR);
    const strength = 0.55 + (idx / hits.length) * 0.5;
    for (let j = 0; j < hn; j++) {
      const id = startIdx + j;
      if (id >= len) break;
      const jt = j / SR;
      const boom = Math.sin(2 * Math.PI * (96 * Math.exp(-jt * 8) + 28) * jt) * Math.exp(-jt * 4.5);
      const clang = Math.sin(2 * Math.PI * (412 + idx * 37) * jt) * Math.exp(-jt * 11) * 0.22;
      const val = (boom + clang) * strength;
      L[id] += val;
      R[id] += val;
    }
  });

  // 13.55s: MASSIVE MONSTER JUMPSCARE SHRIEK!
  mixMonsterScream(st, 13.55, 2.35, 1.32, 777);

  // 15.80s: VISCERAL HEAD EXPLOSION + THICK BLOOD POURING OVER CAMERA!
  mixHeadExplosionAndBlood(st, 15.8, 4.4, 1.38, 999);

  addCorridorReverb(st, 0.28);
  writeWav('trailer_score.wav', st);
}

// ============================================================================
// 2. DARK HORROR MAIN MENU SOUNDTRACK LOOP (22s seamless loop)
// ============================================================================
function buildMenuTheme() {
  const sec = 22.0;
  const st = makeStereo(sec);
  const rng = mulberry32(404);
  const { L, R, len } = st;

  // Seamless dark bowed drone + lonely detuned minor piano notes (Silent Hill / RE7 atmosphere)
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const loopFade = Math.min(1, t / 1.5, (sec - t) / 1.5);
    const breath = 0.75 + 0.25 * Math.sin((2 * Math.PI * t) / 11);

    const bass =
      Math.sin(2 * Math.PI * 36.71 * t) * 0.34 +
      Math.sin(2 * Math.PI * 55.0 * t) * 0.14 +
      Math.sin(2 * Math.PI * 77.78 * t) * 0.08 * breath; // eerie tritone/minor overtone

    // Subtle vintage vinyl/room dust crackle
    const dust = (rng() * 2 - 1) * 0.015;
    L[i] += (bass + dust) * loopFade * 0.78;
    R[i] += (bass - dust) * loopFade * 0.78;
  }

  // Sparse haunting detuned upright piano notes in D minor / Phrygian
  const notes = [
    { t: 1.2, f: 293.66, pan: -0.35 }, // D4
    { t: 3.8, f: 311.13, pan: 0.3 },   // Eb4 (chilling Phrygian half-step)
    { t: 6.9, f: 220.0, pan: -0.2 },   // A3
    { t: 10.6, f: 233.08, pan: 0.4 },  // Bb3
    { t: 14.1, f: 174.61, pan: -0.3 }, // F3
    { t: 17.8, f: 155.56, pan: 0.2 },  // Eb3
  ];

  for (const n of notes) {
    const startIdx = Math.floor(n.t * SR);
    const dur = 4.2;
    const nn = Math.floor(dur * SR);
    for (let j = 0; j < nn; j++) {
      const idx = startIdx + j;
      if (idx >= len) break;
      const jt = j / SR;
      const env = Math.min(1, jt / 0.015) * Math.exp(-jt * 0.95);
      // Slightly detuned double string like an abandoned asylum upright piano
      const tone =
        Math.sin(2 * Math.PI * n.f * jt) * 0.55 +
        Math.sin(2 * Math.PI * (n.f * 1.0045) * jt) * 0.35 +
        Math.sin(2 * Math.PI * (n.f * 2.0) * jt) * 0.14 * Math.exp(-jt * 2.2);
      const val = tone * env * 0.36;
      L[idx] += val * (0.6 - n.pan * 0.35);
      R[idx] += val * (0.6 + n.pan * 0.35);
    }
  }

  addCorridorReverb(st, 0.46);
  writeWav('menu_theme.wav', st);
}

// ============================================================================
// 3. OPPRESSIVE IN-GAME PAVILLON HORROR AMBIENCE LOOP (20s)
// ============================================================================
function buildPavillonAmbience() {
  const sec = 20.0;
  const st = makeStereo(sec);
  const rng = mulberry32(808);
  const { L, R, len } = st;
  const noiseL = new Float32Array(len);
  const noiseR = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    noiseL[i] = rng() * 2 - 1;
    noiseR[i] = rng() * 2 - 1;
  }
  const windL = applyFilter(noiseL, 'bp', (t) => 170 + 65 * Math.sin((2 * Math.PI * t) / 10), 3.2);
  const windR = applyFilter(noiseR, 'bp', (t) => 190 + 60 * Math.cos((2 * Math.PI * t) / 10), 3.2);

  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const loopFade = Math.min(1, t / 1.2, (sec - t) / 1.2);
    const groan = Math.sin(2 * Math.PI * 33.5 * t) * 0.32 + Math.sin(2 * Math.PI * 49.8 * t) * 0.16;
    // Faint distant rusted metal groan halfway through
    const metalEnv = Math.exp(-Math.pow((t - 9.5) / 1.8, 2));
    const metal = Math.sin(2 * Math.PI * (142 - t * 1.4) * t) * metalEnv * 0.14;
    L[i] = (groan + windL[i] * 0.45 + metal * 0.7) * loopFade;
    R[i] = (groan + windR[i] * 0.45 + metal * 1.1) * loopFade;
  }

  addCorridorReverb(st, 0.42);
  writeWav('ambient_pavillon.wav', st);
}

// ============================================================================
// 4. STANDALONE MONSTER SCREAM & GORE EXPLOSION WAVs
// ============================================================================
function buildStandaloneSfx() {
  const scream = makeStereo(2.4);
  mixMonsterScream(scream, 0.02, 2.25, 1.35, 1313);
  addCorridorReverb(scream, 0.25);
  writeWav('monster_scream.wav', scream);

  const gore = makeStereo(3.2);
  mixHeadExplosionAndBlood(gore, 0.02, 3.1, 1.35, 2424);
  addCorridorReverb(gore, 0.2);
  writeWav('gore_explode.wav', gore);
}

buildTrailerScore();
buildMenuTheme();
buildPavillonAmbience();
buildStandaloneSfx();
console.log('All horror studio WAV assets generated in public/audio/');
