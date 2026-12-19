/**
 * Cinema-grade Procedural 3D Spatial Horror Audio Engine (Web Audio API).
 * Features:
 * - Procedural Concrete Corridor Convolution Reverb (HRTF 3D spatialization)
 * - Multi-layered subterranean drone, Edison 50Hz electrical hum, cold air drafts
 * - Dynamic Apprehension Drone (bowed-metal dissonance scaling with terror)
 * - Binaural heartbeat, directional behind-the-ear whispers, wall scratches,
 *   heavy dragging entity footsteps, glass bulb shatter, detuned music box,
 *   and master-limited layered jumpscare stingers.
 */

export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.masterVolume = 0.85;
    this.mode = 'menu'; // 'menu' | 'game'
    this.terrorLevel = 0;

    // Persistent nodes
    this.masterGain = null;
    this.compressor = null;
    this.reverb = null;
    this.reverbSend = null;
    this.noiseBuffer = null;

    // Continuous layers
    this.ambienceGain = null;
    this.bulbHumGain = null;
    this.terrorDroneGain = null;
    this.terrorDroneOsc1 = null;
    this.terrorDroneOsc2 = null;
    this.terrorFilter = null;
    this.breathLoopGain = null;

    // Mastered studio WAV tracks loaded from public/audio/
    this.buffers = {};
    this.buffersLoaded = false;
    this.menuMusicSource = null;
    this.menuMusicGain = null;
    this.gameAmbSource = null;
    this.gameAmbGain = null;
    this.trailerSource = null;
    this.trailerGain = null;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();
    this.initialized = true;

    // Master chain with safety DynamicsCompressor
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.knee.value = 14;
    this.compressor.ratio.value = 8;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.18;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.masterVolume;

    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Build shared 3-second white noise buffer
    const sr = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sr * 3, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Build procedural damp concrete corridor reverb IR (~2.4s decay)
    this.reverb = this.ctx.createConvolver();
    const irLen = Math.floor(sr * 2.4);
    const ir = this.ctx.createBuffer(2, irLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const chData = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        const t = i / irLen;
        const decay = Math.pow(1 - t, 2.75);
        // Subtle early reflections for narrow hallway walls
        const early = i < sr * 0.08 && i % 420 < 4 ? 1.8 : 1.0;
        chData[i] = (Math.random() * 2 - 1) * decay * early * 0.42;
      }
    }
    this.reverb.buffer = ir;

    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.55;
    this.reverbSend.connect(this.reverb);
    this.reverb.connect(this.compressor);

    this._startAmbientBed();
    this._loadStudioTracks();
    return true;
  }

  async _loadStudioTracks() {
    if (this.buffersLoaded || !this.ctx) return;
    this.buffersLoaded = true;
    const files = {
      trailer: './audio/trailer_score.wav',
      menu: './audio/menu_theme.wav',
      pavillon: './audio/ambient_pavillon.wav',
      scream: './audio/monster_scream.wav',
      gore: './audio/gore_explode.wav',
    };
    await Promise.all(
      Object.entries(files).map(async ([key, url]) => {
        try {
          const resp = await fetch(url);
          if (!resp.ok) return;
          const arr = await resp.arrayBuffer();
          this.buffers[key] = await this.ctx.decodeAudioData(arr);
        } catch {
          // Graceful fallback to real-time procedural synthesis
        }
      })
    );
    this._syncMusicLoops();
  }

  _syncMusicLoops() {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.buffers.menu && !this.menuMusicSource) {
      this.menuMusicGain = this.ctx.createGain();
      this.menuMusicGain.gain.value = this.mode === 'menu' ? 0.42 : 0.0;
      this.menuMusicGain.connect(this.compressor);
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers.menu;
      src.loop = true;
      src.connect(this.menuMusicGain);
      src.start(now);
      this.menuMusicSource = src;
    }

    if (this.buffers.pavillon && !this.gameAmbSource) {
      this.gameAmbGain = this.ctx.createGain();
      this.gameAmbGain.gain.value = this.mode === 'game' ? 0.36 : 0.0;
      this.gameAmbGain.connect(this.compressor);
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers.pavillon;
      src.loop = true;
      src.connect(this.gameAmbGain);
      src.start(now);
      this.gameAmbSource = src;
    }
  }

  playTrailerScore(offsetSec = 0) {
    this.stopTrailerScore();
    if (!this.initialized || !this.ctx) return false;
    const buf = this.buffers.trailer;
    if (!buf) return false;
    const now = this.ctx.currentTime;
    this.trailerGain = this.ctx.createGain();
    this.trailerGain.gain.setValueAtTime(0.92, now);
    this.trailerGain.connect(this.compressor);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.trailerGain);
    src.start(now, Math.max(0, Math.min(buf.duration - 0.1, offsetSec)));
    this.trailerSource = src;
    return true;
  }

  stopTrailerScore() {
    if (this.trailerSource) {
      try {
        this.trailerSource.stop();
      } catch {
        // Ignore
      }
      this.trailerSource = null;
    }
  }

  playGoreExplosion() {
    if (!this.initialized || !this.ctx) return;
    if (this.buffers.gore) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers.gore;
      const g = this.ctx.createGain();
      g.gain.value = 0.98;
      src.connect(g);
      g.connect(this.compressor);
      src.start(this.ctx.currentTime);
    } else {
      this.playJumpscare();
    }
  }

  setVolume(val) {
    this.masterVolume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.06);
    }
  }

  setMode(mode) {
    this.mode = mode;
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    if (mode === 'trailer') {
      this.bulbHumGain.gain.setTargetAtTime(0.0, now, 0.25);
      this.ambienceGain.gain.setTargetAtTime(0.05, now, 0.25);
      this.terrorDroneGain.gain.setTargetAtTime(0.0, now, 0.2);
      if (this.menuMusicGain) this.menuMusicGain.gain.setTargetAtTime(0.0, now, 0.25);
      if (this.gameAmbGain) this.gameAmbGain.gain.setTargetAtTime(0.0, now, 0.25);
    } else if (mode === 'menu') {
      this.stopTrailerScore();
      this.bulbHumGain.gain.setTargetAtTime(0.06, now, 0.5);
      this.ambienceGain.gain.setTargetAtTime(0.24, now, 0.6);
      this.terrorDroneGain.gain.setTargetAtTime(0.0, now, 0.4);
      if (this.menuMusicGain) this.menuMusicGain.gain.setTargetAtTime(0.42, now, 1.0);
      if (this.gameAmbGain) this.gameAmbGain.gain.setTargetAtTime(0.0, now, 0.5);
    } else {
      this.stopTrailerScore();
      this.bulbHumGain.gain.setTargetAtTime(0.018, now, 0.5);
      this.ambienceGain.gain.setTargetAtTime(0.28, now, 0.6);
      if (this.menuMusicGain) this.menuMusicGain.gain.setTargetAtTime(0.0, now, 0.5);
      if (this.gameAmbGain) this.gameAmbGain.gain.setTargetAtTime(0.38, now, 0.8);
    }
  }

  _startAmbientBed() {
    const now = this.ctx.currentTime;

    // 1. Subterranean concrete room rumble + cold air draft
    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = 0.26;
    this.ambienceGain.connect(this.compressor);

    const sub1 = this.ctx.createOscillator();
    sub1.type = 'sine';
    sub1.frequency.value = 37;
    const sub2 = this.ctx.createOscillator();
    sub2.type = 'triangle';
    sub2.frequency.value = 55.4;
    const subFilter = this.ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 92;
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.34;
    sub1.connect(subFilter);
    sub2.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(this.ambienceGain);
    sub1.start(now);
    sub2.start(now);

    // Cold wind/ventilation noise
    const draftSrc = this.ctx.createBufferSource();
    draftSrc.buffer = this.noiseBuffer;
    draftSrc.loop = true;
    const draftFilter = this.ctx.createBiquadFilter();
    draftFilter.type = 'bandpass';
    draftFilter.frequency.value = 210;
    draftFilter.Q.value = 2.4;
    const draftLfo = this.ctx.createOscillator();
    draftLfo.frequency.value = 0.08;
    const draftLfoGain = this.ctx.createGain();
    draftLfoGain.gain.value = 85;
    draftLfo.connect(draftLfoGain);
    draftLfoGain.connect(draftFilter.frequency);
    const draftGain = this.ctx.createGain();
    draftGain.gain.value = 0.14;
    draftSrc.connect(draftFilter);
    draftFilter.connect(draftGain);
    draftGain.connect(this.ambienceGain);
    draftSrc.start(now);
    draftLfo.start(now);

    // 2. Vintage Edison filament 50Hz/100Hz electrical buzz
    this.bulbHumGain = this.ctx.createGain();
    this.bulbHumGain.gain.value = 0.065;
    this.bulbHumGain.connect(this.compressor);

    const hum1 = this.ctx.createOscillator();
    hum1.type = 'sawtooth';
    hum1.frequency.value = 50;
    const hum2 = this.ctx.createOscillator();
    hum2.type = 'sine';
    hum2.frequency.value = 100.2;
    const humFilter = this.ctx.createBiquadFilter();
    humFilter.type = 'bandpass';
    humFilter.frequency.value = 135;
    humFilter.Q.value = 1.6;
    hum1.connect(humFilter);
    hum2.connect(humFilter);
    humFilter.connect(this.bulbHumGain);
    hum1.start(now);
    hum2.start(now);

    // 3. Dynamic Apprehension / Terror Bowed-Metal Drone
    this.terrorDroneGain = this.ctx.createGain();
    this.terrorDroneGain.gain.value = 0.0;
    this.terrorFilter = this.ctx.createBiquadFilter();
    this.terrorFilter.type = 'bandpass';
    this.terrorFilter.frequency.value = 320;
    this.terrorFilter.Q.value = 4.5;

    this.terrorDroneOsc1 = this.ctx.createOscillator();
    this.terrorDroneOsc1.type = 'sawtooth';
    this.terrorDroneOsc1.frequency.value = 73.4;

    this.terrorDroneOsc2 = this.ctx.createOscillator();
    this.terrorDroneOsc2.type = 'sawtooth';
    this.terrorDroneOsc2.frequency.value = 77.9; // Unsettling minor-second dissonance

    const terrorHigh = this.ctx.createOscillator();
    terrorHigh.type = 'sine';
    terrorHigh.frequency.value = 618;
    const terrorHighGain = this.ctx.createGain();
    terrorHighGain.gain.value = 0.16;

    this.terrorDroneOsc1.connect(this.terrorFilter);
    this.terrorDroneOsc2.connect(this.terrorFilter);
    terrorHigh.connect(terrorHighGain);
    terrorHighGain.connect(this.terrorFilter);
    this.terrorFilter.connect(this.terrorDroneGain);
    this.terrorDroneGain.connect(this.compressor);
    this.terrorDroneGain.connect(this.reverbSend);

    this.terrorDroneOsc1.start(now);
    this.terrorDroneOsc2.start(now);
    terrorHigh.start(now);
  }

  updateListener(camera) {
    if (!this.initialized || !this.ctx) return;
    const listener = this.ctx.listener;
    const pos = camera.position;
    if (listener.positionX) {
      listener.positionX.value = pos.x;
      listener.positionY.value = pos.y;
      listener.positionZ.value = pos.z;
    } else if (listener.setPosition) {
      listener.setPosition(pos.x, pos.y, pos.z);
    }

    // Forward & up vectors from camera world matrix
    const m = camera.matrixWorld.elements;
    const fx = -m[8], fy = -m[9], fz = -m[10];
    const ux = m[4], uy = m[5], uz = m[6];
    if (listener.forwardX) {
      listener.forwardX.value = fx;
      listener.forwardY.value = fy;
      listener.forwardZ.value = fz;
      listener.upX.value = ux;
      listener.upY.value = uy;
      listener.upZ.value = uz;
    } else if (listener.setOrientation) {
      listener.setOrientation(fx, fy, fz, ux, uy, uz);
    }
  }

  setTerrorLevel(level) {
    this.terrorLevel = Math.max(0, Math.min(1, level));
    if (!this.initialized || this.mode !== 'game') return;
    const now = this.ctx.currentTime;
    this.terrorDroneGain.gain.setTargetAtTime(this.terrorLevel * 0.24, now, 0.18);
    this.terrorFilter.frequency.setTargetAtTime(220 + this.terrorLevel * 1200, now, 0.2);
    this.terrorDroneOsc2.frequency.setTargetAtTime(77.5 + this.terrorLevel * 5.2, now, 0.25);
  }

  _createPanner(pos, refDist = 2.2, maxDist = 28) {
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDist;
    panner.maxDistance = maxDist;
    panner.rolloffFactor = 1.35;
    panner.positionX.value = pos.x;
    panner.positionY.value = pos.y;
    panner.positionZ.value = pos.z;
    panner.connect(this.compressor);
    panner.connect(this.reverbSend);
    return panner;
  }

  // ==================== UI & PLAYER FOLEY ====================

  playMenuTick() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.045);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playMenuConfirm() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.35);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.compressor);
    g.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playBulbBuzzSpike() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 1400;
    bp.Q.value = 3.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.compressor);
    src.start(now, Math.random() * 2, 0.08);
  }

  playFootstep(sprint = false, crouch = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const vol = crouch ? 0.045 : sprint ? 0.24 : 0.11;

    // Low boot thud
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(sprint ? 115 : 88, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.075);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(vol * 0.9, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(og);
    og.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.09);

    // Concrete dust grit scrape
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 650 + Math.random() * 450;
    f.Q.value = 1.4;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(vol * 0.55, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    src.connect(f);
    f.connect(ng);
    ng.connect(this.compressor);
    if (sprint) ng.connect(this.reverbSend);
    src.start(now, Math.random() * 2, 0.08);
  }

  playFlashlightClick() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 3400;
    hp.Q.value = 4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.compressor);
    src.start(now, 0.2, 0.03);
  }

  playDynamoCrank() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(340, now + 0.14);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(f);
    f.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playDoorCreak(pos, opening = true) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const out = pos ? this._createPanner(pos, 2, 22) : this.compressor;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const startF = opening ? 165 : 230;
    const endF = opening ? 245 : 132;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + 0.52);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 680;
    bp.Q.value = 7;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.56);

    osc.connect(bp);
    bp.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.58);
  }

  playDoorLocked() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.095;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(140 - i * 24, t);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.065);
    }
  }

  playUnlock() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    [520, 780, 390].forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(g);
      g.connect(this.compressor);
      g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + 0.07);
    });
  }

  playLockerSound(enter = true) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(enter ? 480 : 620, now);
    bp.Q.value = 5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.compressor);
    g.connect(this.reverbSend);
    src.start(now, 0.3, 0.26);
  }

  playPaperRustle() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2400;
    hp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.compressor);
    src.start(now, Math.random(), 0.2);
  }

  playPickup() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playFuseSlot(final = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    // Heavy electrical clunk + power surge hum
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(60, now);
    osc.frequency.linearRampToValueAtTime(final ? 140 : 95, now + 0.55);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 360;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.compressor);
    g.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + 0.9);

    if (final) {
      // Industrial klaxon chime echoing down the entire wing!
      for (let i = 0; i < 3; i++) {
        const t = now + 0.35 + i * 0.72;
        const k = this.ctx.createOscillator();
        k.type = 'sawtooth';
        k.frequency.setValueAtTime(310, t);
        k.frequency.linearRampToValueAtTime(248, t + 0.45);
        const kf = this.ctx.createBiquadFilter();
        kf.type = 'bandpass';
        kf.frequency.value = 620;
        kf.Q.value = 3;
        const kg = this.ctx.createGain();
        kg.gain.setValueAtTime(0.22, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
        k.connect(kf);
        kf.connect(kg);
        kg.connect(this.compressor);
        kg.connect(this.reverbSend);
        k.start(t);
        k.stop(t + 0.55);
      }
    }
  }

  playHeartbeat(intensity = 0.5) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.45, 0.08 + intensity * 0.34);

    const beat = (offset, freq, gainMult) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol * gainMult, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.15);
    };

    beat(0, 68, 0.85);
    beat(0.16, 56, 1.0);
  }

  playBreathGasp() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(750, now);
    f.frequency.exponentialRampToValueAtTime(1450, now + 0.25);
    f.Q.value = 2.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(f);
    f.connect(g);
    g.connect(this.compressor);
    g.connect(this.reverbSend);
    src.start(now, 0.5, 0.45);
  }

  // ==================== 3D SPATIAL ENTITY & HORROR EVENTS ====================

  playEntityStep(pos, running = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const panner = this._createPanner(pos, 2.5, 28);

    // Heavy wet thud
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(running ? 92 : 66, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(running ? 0.65 : 0.44, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.19);

    // Dragging scrape
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 420;
    f.Q.value = 2.2;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(running ? 0.22 : 0.16, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(f);
    f.connect(ng);
    ng.connect(panner);
    src.start(now, Math.random() * 1.5, 0.24);
  }

  playEntityBreath(pos, close = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const panner = this._createPanner(pos, 1.8, 22);

    // Wet raspy throat exhale
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(520, now);
    f.frequency.linearRampToValueAtTime(340, now + 0.8);
    f.Q.value = 4.2;

    // Subtle guttural vocal formant
    const throat = this.ctx.createOscillator();
    throat.type = 'sawtooth';
    throat.frequency.setValueAtTime(84, now);
    throat.frequency.linearRampToValueAtTime(64, now + 0.78);
    const tg = this.ctx.createGain();
    tg.gain.value = 0.08;

    const g = this.ctx.createGain();
    const peak = close ? 0.42 : 0.24;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.24);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);

    src.connect(f);
    throat.connect(tg);
    tg.connect(f);
    f.connect(g);
    g.connect(panner);

    src.start(now, Math.random(), 0.95);
    throat.start(now);
    throat.stop(now + 0.95);
  }

  playWhisperBehindEar(camera, side = 1) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;

    // Compute world position 0.55m behind player's left (-1) or right (+1) ear
    const m = camera.matrixWorld.elements;
    const rightX = m[0], rightY = m[1], rightZ = m[2];
    const fwdX = -m[8], fwdY = -m[9], fwdZ = -m[10];
    const pos = {
      x: camera.position.x + rightX * side * 0.55 - fwdX * 0.45,
      y: camera.position.y + rightY * side * 0.55 - fwdY * 0.45,
      z: camera.position.z + rightZ * side * 0.55 - fwdZ * 0.45,
    };

    const panner = this._createPanner(pos, 0.4, 8);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1950, now);
    f.frequency.linearRampToValueAtTime(2800, now + 0.35);
    f.frequency.linearRampToValueAtTime(1300, now + 0.95);
    f.Q.value = 6.5;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.14);
    g.gain.linearRampToValueAtTime(0.08, now + 0.42);
    g.gain.linearRampToValueAtTime(0.22, now + 0.62);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

    src.connect(f);
    f.connect(g);
    g.connect(panner);
    src.start(now, Math.random() * 1.4, 1.1);
  }

  playDistantSlam(pos) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const panner = this._createPanner(pos, 3.5, 42);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.32);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.85, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.4);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 820;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.55, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(panner);
    src.start(now, 0.1, 0.28);
  }

  playBulbShatter(pos) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const panner = pos ? this._createPanner(pos, 2.5, 28) : this.compressor;

    // Explosive glass pop + tinkle shards
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.58, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(hp);
    hp.connect(g);
    g.connect(panner);
    src.start(now, 0.4, 0.28);

    // High glass pings
    for (let i = 0; i < 6; i++) {
      const t = now + 0.04 + i * 0.048 + Math.random() * 0.03;
      const ping = this.ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.value = 3100 + Math.random() * 2800;
      const pg = this.ctx.createGain();
      pg.gain.setValueAtTime(0.07, t);
      pg.gain.exponentialRampToValueAtTime(0.0005, t + 0.09);
      ping.connect(pg);
      pg.connect(panner);
      ping.start(t);
      ping.stop(t + 0.1);
    }
  }

  playWaterDrip(pos) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const panner = this._createPanner(pos, 1.5, 22);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const base = 1100 + Math.random() * 550;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.65, now + 0.055);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.07);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playMusicBoxNote(pos, freq) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const panner = this._createPanner(pos, 2.0, 20);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    // Slightly detuned creepy pitch
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.992, now + 1.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0006, now + 1.2);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 1.25);
  }

  playSightingStinger() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    // Sharp discordant horror violin/waterphone shriek + sub thump
    const freqs = [587.3, 622.25, 1244.5]; // Dissonant minor 2nd + high shriek
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 2 ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (idx === 0 ? 0.92 : 1.07), now + 1.1);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 3.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.17, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.compressor);
      g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 1.3);
    });

    // Sub punch
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(84, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    sub.connect(sg);
    sg.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.62);
  }

  playJumpscare() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;

    // Layer studio mastered demonic shriek WAV if decoded!
    if (this.buffers.scream) {
      const sSrc = this.ctx.createBufferSource();
      sSrc.buffer = this.buffers.scream;
      const sgWav = this.ctx.createGain();
      sgWav.gain.value = 0.92;
      sSrc.connect(sgWav);
      sgWav.connect(this.compressor);
      sSrc.start(now);
    }

    // 1. Massive low-end horror slam
    const sub = this.ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.85);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.85, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    sub.connect(lp);
    lp.connect(sg);
    sg.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 1.05);

    // 2. Layered monstrous shriek (FM modulated dissonant oscillators)
    const freqs = [295, 317, 628, 912];
    freqs.forEach((f) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.28, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.85);

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 46;
      const lfoG = this.ctx.createGain();
      lfoG.gain.value = 58;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);

      osc.connect(g);
      g.connect(this.compressor);
      g.connect(this.reverbSend);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.95);
      lfo.stop(now + 0.95);
    });

    // 3. Harsh tearing static noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1450;
    bp.Q.value = 1.2;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.52, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.compressor);
    src.start(now, 0, 0.75);
  }
}
