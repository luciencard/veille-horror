import * as THREE from 'three';
import { DualSenseInput } from './input/DualSenseInput.js';
import { HorrorAudio } from './audio/HorrorAudio.js';
import { TextureLibrary } from './graphics/ProceduralTextures.js';
import { HorrorPostProcessor } from './graphics/PostProcessor.js';
import { MainMenuScene } from './scenes/MainMenuScene.js';
import { GameplayScene } from './scenes/GameplayScene.js';
import { TrailerIntroScene } from './scenes/TrailerIntroScene.js';
import { PrologueHospitalScene } from './scenes/PrologueHospitalScene.js';
import { EndingCinematicScene } from './scenes/EndingCinematicScene.js';
import { BloodLensOverlay } from './ui/BloodLensOverlay.js';
import { TRANSLATIONS } from './data/i18n.js';
import { ps5Icon, hydratePS5Icons } from './ui/PS5Icons.js';

const SAVE_KEY = 'veille_checkpoint_v1';
const SETTINGS_KEY = 'veille_settings_v1';

class VeilleApp {
  constructor() {
    this.settings = this._loadSettings();
    this.saveData = this._loadCheckpoint();

    // App modes: 'boot' | 'trailer' | 'menu' | 'intro' | 'playing' | 'note' | 'journal' | 'paused' | 'dead' | 'ending'
    this.isDesktopApp = /electron/i.test(navigator.userAgent) || Boolean(window.VEILLE_DESKTOP);
    this.mode = this.isDesktopApp ? 'trailer' : 'boot';
    this.menuSubState = 'root'; // 'root' | 'options' | 'controls'
    this.pauseSubState = 'root'; // 'root' | 'controls'

    this.menuIndex = this.saveData ? 0 : 1; // Default highlight CONTINUER if save exists, else NOUVELLE PARTIE
    this.optionsIndex = 0;
    this.pauseIndex = 0;
    this.deathIndex = 0;

    this.audioUnlocked = false;
    this.introTimer = 0;
    this.saveBannerTimer = 0;
    this.lastTime = performance.now();
    this.totalTime = 0;

    this._cacheDom();
    this._initRenderer();
    this._initSystems();
    this._bindDomEvents();
    this._applyLanguage();
    this._refreshMenuSelection();
    this._updateControllerStatusUI(this.input.getStatus());

    if (this.isDesktopApp) {
      // Desktop .exe has autoplay unlocked -> jump straight into PXR GAME PRESENTS trailer!
      if (this.audio.unlock()) {
        this.audioUnlocked = true;
        this.dom.audioHint.classList.add('hidden');
      }
      this._startTrailerIntro();
    } else {
      // Web browser: dark 1-tap/PS5-Cross splash guarantees 100% loud audio for PXR GAME intro + scream + explosion!
      this.dom.bootSplash.classList.remove('hidden');
      this.dom.blackout.classList.add('clear');
    }

    this._loop(performance.now());
  }

  _loadSettings() {
    const defaults = {
      volume: 0.85,
      sensitivity: 1.0,
      vibration: true,
      gamma: 1.05,
      hints: true,
      goreBlur: false,
      language: 'fr',
    };
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch {
      return defaults;
    }
  }

  _saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota errors
    }
  }

  _loadCheckpoint() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _saveCheckpoint(data) {
    this.saveData = data;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore
    }
    this.dom.saveIndicator.classList.remove('hidden');
    this.saveBannerTimer = 2.4;
    this._updateContinueAvailability();
  }

  t() {
    return TRANSLATIONS[this.settings.language] || TRANSLATIONS.fr;
  }

  _initRenderer() {
    this.canvas = document.getElementById('webgl-canvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.post = new HorrorPostProcessor(this.renderer);
    this.bloodOverlay = new BloodLensOverlay(document.getElementById('blood-canvas'));
  }

  _initSystems() {
    this.input = new DualSenseInput();
    this.input.sensitivity = this.settings.sensitivity;
    this.input.vibrationEnabled = this.settings.vibration;

    this.audio = new HorrorAudio();
    this.audio.setVolume(this.settings.volume);

    this.textures = new TextureLibrary();
    this.menuScene = new MainMenuScene(this.textures, this.audio);
    this.trailerScene = new TrailerIntroScene(
      this.textures,
      this.audio,
      this.input,
      this.bloodOverlay,
      {
        onTitleCard: (card) => this._setTrailerCard(card),
        onGoreActive: (active) => this._setGoreVeil(active),
        onComplete: () => this._enterMainMenuFromTrailer(),
      }
    );
    this.prologueScene = new PrologueHospitalScene(
      this.textures,
      this.audio,
      this.input,
      this.bloodOverlay,
      {
        t: () => this.t(),
        onHudUpdate: (state) => this._updateGameplayHud(state),
        onGoreActive: (active) => this._setGoreVeil(active),
        onTitleCard: (card) => this._setTrailerCard(card),
        onComplete: () => this._transitionFromPrologueToAct2(),
      }
    );
    this.endingScene = new EndingCinematicScene(
      this.textures,
      this.audio,
      this.input,
      this.bloodOverlay,
      {
        onGoreActive: (active) => this._setGoreVeil(active),
        onFinished: (endingKey) => this._showEndingSummary(endingKey),
      }
    );
    this.pendingEndingStats = null;
    this.gameScene = new GameplayScene(this.textures, this.audio, this.input, {
      t: () => this.t(),
      onHudUpdate: (state) => this._updateGameplayHud(state),
      onOpenNote: (noteKey) => this._openNote(noteKey),
      onOpenJournal: (data) => this._openJournal(data),
      onDeath: () => this._enterDeathScreen(),
      onTriggerEnding: (endingKey, stats) => this._startEndingCinematic(endingKey, stats),
      onSave: (saveState) => this._saveCheckpoint(saveState),
    });

    this.input.onStatusChange((status) => this._updateControllerStatusUI(status));
  }

  _cacheDom() {
    const q = (id) => document.getElementById(id);
    this.dom = {
      blackout: q('blackout-fade'),
      goreBlurVeil: q('gore-blur-veil'),
      goreBlurBadge: q('gore-blur-badge'),
      bootSplash: q('boot-splash'),
      btnBootStart: q('btn-boot-start'),
      trailerOverlay: q('trailer-overlay'),
      trailerCard: q('trailer-card'),
      trailerCardMain: q('trailer-card-main'),
      trailerCardSub: q('trailer-card-sub'),
      mainMenu: q('main-menu'),
      menuNav: q('menu-main-nav'),
      menuItems: [...document.querySelectorAll('#menu-main-nav .menu-item')],
      btnContinue: q('btn-continue'),
      optionsPanel: q('menu-options-panel'),
      optionRows: [...document.querySelectorAll('#options-list .option-row, #options-list .back-item')],
      controlsPanel: q('menu-controls-panel'),
      controlsList: q('ps5-controls-list'),
      menuFooterPrompts: q('menu-footer-prompts'),
      menuSubline: q('menu-subtitle-text'),
      ctrlStatusMenu: q('controller-status-menu'),
      ctrlStatusText: q('controller-status-text'),
      ctrlStatusPause: q('controller-status-pause'),
      audioHint: q('audio-hint'),
      audioHintLabel: q('audio-hint-label'),

      introOverlay: q('intro-overlay'),
      introLines: q('intro-lines'),

      hud: q('gameplay-hud'),
      reticle: q('reticle'),
      interactPrompt: q('interact-prompt'),
      interactBtnIcon: q('interact-btn-icon'),
      interactText: q('interact-text'),
      interactHoldBar: q('interact-hold-bar'),
      interactHoldFill: q('interact-hold-fill'),
      subtitleBox: q('subtitle-box'),
      objectiveBanner: q('objective-banner'),
      vitalStrip: q('vital-strip'),
      vitalLifeFill: q('vital-life-fill'),
      vitalPowerFill: q('vital-power-fill'),
      vitalBrainFill: q('vital-brain-fill'),
      breathIndicator: q('breath-indicator'),
      breathFill: q('breath-fill'),
      batteryIndicator: q('battery-indicator'),
      batteryFill: q('battery-fill'),
      hudPs5Strip: q('hud-ps5-strip'),
      saveIndicator: q('save-indicator'),
      pointerHint: q('pointer-hint'),
      lockerSlats: q('locker-slats'),
      terrorVignette: q('terror-vignette'),

      noteOverlay: q('note-overlay'),
      noteTitle: q('note-title'),
      noteDate: q('note-date'),
      noteBody: q('note-body'),

      journalOverlay: q('journal-overlay'),
      journalObjective: q('journal-objective-text'),
      journalItems: q('journal-items-list'),
      journalNotes: q('journal-notes-list'),

      pauseOverlay: q('pause-overlay'),
      pauseNav: q('pause-nav'),
      pauseItems: [...document.querySelectorAll('#pause-nav .menu-item')],
      pauseControlsView: q('pause-controls-view'),
      pauseControlsList: q('pause-controls-list'),

      deathOverlay: q('death-overlay'),
      deathQuote: q('death-quote'),
      deathItems: [...document.querySelectorAll('#death-overlay .menu-item')],

      endingOverlay: q('ending-overlay'),
      endingTag: q('ending-tag'),
      endingTitle: q('ending-title'),
      endingText: q('ending-text'),
      endingStats: q('ending-stats'),
      btnEndingMenu: q('btn-ending-menu'),
    };

    hydratePS5Icons(document);
  }

  _bindDomEvents() {
    const unlockAudio = () => {
      if (!this.audioUnlocked) {
        if (this.audio.unlock()) {
          this.audioUnlocked = true;
          this.audio.setMode(this.mode === 'menu' ? 'menu' : 'game');
          this.dom.audioHint.classList.add('hidden');
        }
      }
    };

    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h);
      this.post.resize(w, h, dpr);
      this.bloodOverlay.resize(w, h);
      this.menuScene.resize(w, h);
      this.trailerScene.resize(w, h);
      this.prologueScene.resize(w, h);
      this.endingScene.resize(w, h);
      this.gameScene.resize(w, h);
    });

    // Boot Splash click -> unlocks 3D horror audio & launches PXR GAME PRESENTS + Trailer + Head Explosion!
    const launchFromBoot = () => {
      if (this.mode !== 'boot') return;
      unlockAudio();
      this.dom.bootSplash.classList.add('hidden');
      this._startTrailerIntro();
    };
    this.dom.bootSplash.addEventListener('click', launchFromBoot);
    this.dom.btnBootStart.addEventListener('click', (e) => {
      e.stopPropagation();
      launchFromBoot();
    });

    // Click canvas during gameplay or prologue to acquire mouse pointer lock (optional alongside PS5 controller)
    this.canvas.addEventListener('click', () => {
      unlockAudio();
      if (this.mode === 'playing' || this.mode === 'prologue') {
        this.input.requestPointerLock(this.canvas);
      }
    });

    // Main Menu mouse hover & click
    this.dom.menuItems.forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => {
        if (btn.classList.contains('disabled')) return;
        this.menuIndex = idx;
        this._refreshMenuSelection();
        this.audio.playMenuTick();
      });
      btn.addEventListener('click', () => {
        unlockAudio();
        if (btn.classList.contains('disabled')) return;
        this.menuIndex = idx;
        this._activateMenuItem();
      });
    });

    // Options rows mouse interaction
    this.dom.optionRows.forEach((row, idx) => {
      row.addEventListener('mouseenter', () => {
        this.optionsIndex = idx;
        this._refreshOptionsSelection();
      });
      row.addEventListener('click', () => {
        unlockAudio();
        this.optionsIndex = idx;
        if (row.dataset.action === 'back-from-sub') {
          this._closeMenuSubpanel();
        } else {
          this._adjustOption(row.dataset.option, 1);
        }
      });
    });

    // Back button inside PS5 Controls subpanel
    this.dom.controlsPanel.querySelector('[data-action="back-from-sub"]').addEventListener('click', () => {
      this._closeMenuSubpanel();
    });

    // Pause menu mouse interaction
    this.dom.pauseItems.forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => {
        this.pauseIndex = idx;
        this._refreshPauseSelection();
      });
      btn.addEventListener('click', () => {
        this.pauseIndex = idx;
        this._activatePauseItem();
      });
    });
    this.dom.pauseControlsView.querySelector('[data-pause="back-controls"]').addEventListener('click', () => {
      this.pauseSubState = 'root';
      this.dom.pauseControlsView.classList.add('hidden');
      this.dom.pauseNav.classList.remove('hidden');
    });

    // Close note / journal on click
    this.dom.noteOverlay.addEventListener('click', () => this._closeNote());
    this.dom.journalOverlay.addEventListener('click', () => this._closeJournal());

    // Death screen buttons
    this.dom.deathItems.forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => {
        this.deathIndex = idx;
        this._refreshDeathSelection();
      });
      btn.addEventListener('click', () => {
        this.deathIndex = idx;
        this._activateDeathItem();
      });
    });

    // Ending button
    this.dom.btnEndingMenu.addEventListener('click', () => this._returnToMainMenu());
  }

  _updateControllerStatusUI(status) {
    if (!this.dom) return;
    const t = this.t();
    let msg = t.ctrlWaiting;
    if (status.connected) {
      msg = status.isDualSense ? t.ctrlConnected : t.ctrlGeneric;
    }
    this.dom.ctrlStatusText.textContent = msg;
    this.dom.ctrlStatusPause.textContent = msg;
    this.dom.ctrlStatusMenu.classList.toggle('connected', status.connected);
    this.dom.ctrlStatusPause.parentElement.classList.toggle('connected', status.connected);
  }

  _updateContinueAvailability() {
    const hasSave = Boolean(this.saveData);
    this.dom.btnContinue.classList.toggle('disabled', !hasSave);
    if (!hasSave && this.menuIndex === 0) {
      this.menuIndex = 1;
    }
    this._refreshMenuSelection();
  }

  _applyLanguage() {
    const t = this.t();
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (t[key]) el.textContent = t[key];
    });
    this.dom.menuSubline.textContent = t.subtitle;
    this.dom.audioHintLabel.textContent = t.audioHint;

    // Populate PS5 DualSense controls reference lists
    const buildControlsHtml = () =>
      t.controlsList
        .map(
          (row) => `
          <div class="ctrl-row">
            <span class="ctrl-glyphs">${row.icons.map((ic) => ps5Icon(ic)).join('')}</span>
            <span class="ctrl-desc">${row.label}</span>
            <span class="ctrl-kb">${row.kb}</span>
          </div>`
        )
        .join('');

    this.dom.controlsList.innerHTML = buildControlsHtml();
    this.dom.pauseControlsList.innerHTML = buildControlsHtml();

    // Bottom-right minimal PS5 strip in gameplay
    this.dom.hudPs5Strip.innerHTML = t.hudStrip
      .map((s) => `<span class="hud-strip-item">${ps5Icon(s.icon)}<span>${s.label}</span></span>`)
      .join('');

    this._renderFooterPrompts();
    this._renderOptionsValues();
    this._updateContinueAvailability();
    this._updateControllerStatusUI(this.input.getStatus());
  }

  _renderFooterPrompts() {
    const t = this.t();
    if (this.menuSubState === 'options') {
      this.dom.menuFooterPrompts.innerHTML = `
        <span class="ps5-prompt-chip">${ps5Icon('dpad')} ${t.adjustHint}</span>
        <span class="ps5-prompt-chip">${ps5Icon('circle')} ${t.backHint}</span>
      `;
    } else if (this.menuSubState === 'controls') {
      this.dom.menuFooterPrompts.innerHTML = `
        <span class="ps5-prompt-chip">${ps5Icon('circle')} ${t.backHint}</span>
      `;
    } else {
      this.dom.menuFooterPrompts.innerHTML = `
        <span class="ps5-prompt-chip">${ps5Icon('dpad')} ${t.navHint}</span>
        <span class="ps5-prompt-chip">${ps5Icon('cross')} ${t.selectHint}</span>
      `;
    }
  }

  _renderOptionsValues() {
    const t = this.t();
    document.getElementById('opt-val-volume').textContent = `${Math.round(this.settings.volume * 100)}%`;
    document.getElementById('opt-val-sensitivity').textContent = this.settings.sensitivity.toFixed(1);
    document.getElementById('opt-val-vibration').textContent = this.settings.vibration ? t.on : t.off;
    document.getElementById('opt-val-gamma').textContent = this.settings.gamma.toFixed(2);
    document.getElementById('opt-val-hints').textContent = this.settings.hints ? t.yes : t.no;
    document.getElementById('opt-val-goreBlur').textContent = this.settings.goreBlur ? t.yes : t.no;
    document.getElementById('opt-val-language').textContent = t.langName;
    this.dom.goreBlurBadge.textContent = t.goreBlurBadge;
    this.dom.hudPs5Strip.classList.toggle('hidden', !this.settings.hints);
  }

  _setGoreVeil(active) {
    const show = Boolean(active && this.settings.goreBlur);
    this.dom.goreBlurVeil.classList.toggle('hidden', !show);
  }

  _refreshMenuSelection() {
    this.dom.menuItems.forEach((el, i) => {
      el.classList.toggle('selected', i === this.menuIndex);
    });
  }

  _refreshOptionsSelection() {
    this.dom.optionRows.forEach((el, i) => {
      el.classList.toggle('selected', i === this.optionsIndex);
    });
  }

  _refreshPauseSelection() {
    this.dom.pauseItems.forEach((el, i) => {
      el.classList.toggle('selected', i === this.pauseIndex);
    });
  }

  _refreshDeathSelection() {
    this.dom.deathItems.forEach((el, i) => {
      el.classList.toggle('selected', i === this.deathIndex);
    });
  }

  _activateMenuItem() {
    const btn = this.dom.menuItems[this.menuIndex];
    if (!btn || btn.classList.contains('disabled')) return;
    const action = btn.dataset.action;
    this.audio.playMenuConfirm();
    this.input.pulseClick(0.35);

    if (action === 'continue' && this.saveData) {
      this._startGame(true);
    } else if (action === 'newgame') {
      this._startGame(false);
    } else if (action === 'options') {
      this.menuSubState = 'options';
      this.optionsIndex = 0;
      this.dom.menuNav.classList.add('hidden');
      this.dom.optionsPanel.classList.remove('hidden');
      this._refreshOptionsSelection();
      this._renderFooterPrompts();
    } else if (action === 'controls') {
      this.menuSubState = 'controls';
      this.dom.menuNav.classList.add('hidden');
      this.dom.controlsPanel.classList.remove('hidden');
      this._renderFooterPrompts();
    } else if (action === 'trailer') {
      this.dom.mainMenu.classList.remove('active');
      this.dom.mainMenu.classList.add('hidden');
      this._startTrailerIntro();
    }
  }

  _startTrailerIntro() {
    this.mode = 'trailer';
    this.dom.mainMenu.classList.remove('active');
    this.dom.mainMenu.classList.add('hidden');
    this.dom.trailerOverlay.classList.remove('hidden');
    this.dom.blackout.classList.add('clear');
    this.trailerScene.start();
  }

  _setTrailerCard(card) {
    if (!card) {
      this.dom.trailerCard.classList.add('hidden');
      if (this.mode === 'prologue') {
        this.dom.trailerOverlay.classList.add('hidden');
      }
      return;
    }
    this.dom.trailerOverlay.classList.remove('hidden');
    this.dom.trailerCard.classList.remove('hidden', 'studio', 'trailer');
    if (card.style) this.dom.trailerCard.classList.add(card.style);
    this.dom.trailerCard.style.animation = 'none';
    void this.dom.trailerCard.offsetWidth;
    this.dom.trailerCard.style.animation = '';
    this.dom.trailerCardMain.textContent = card.main;
    this.dom.trailerCardSub.textContent = card.sub || '';
  }

  _enterMainMenuFromTrailer(skipped = false) {
    this.trailerScene.stop();
    this.dom.trailerOverlay.classList.add('hidden');
    this.dom.trailerCard.classList.add('hidden');
    if (skipped) {
      this.bloodOverlay.clear();
    }
    this.mode = 'menu';
    this.menuSubState = 'root';
    this.dom.optionsPanel.classList.add('hidden');
    this.dom.controlsPanel.classList.add('hidden');
    this.dom.menuNav.classList.remove('hidden');
    this.dom.mainMenu.classList.remove('hidden');
    this.dom.mainMenu.classList.add('active');
    this.audio.setMode('menu');
    this._updateContinueAvailability();
    this._renderFooterPrompts();
  }

  _closeMenuSubpanel() {
    this.menuSubState = 'root';
    this.dom.optionsPanel.classList.add('hidden');
    this.dom.controlsPanel.classList.add('hidden');
    this.dom.menuNav.classList.remove('hidden');
    this.audio.playMenuTick();
    this.input.pulseClick(0.18);
    this._renderFooterPrompts();
  }

  _adjustOption(opt, dir) {
    this.audio.playMenuTick();
    this.input.pulseClick(0.16);
    switch (opt) {
      case 'volume':
        this.settings.volume = Math.max(0, Math.min(1, +(this.settings.volume + dir * 0.1).toFixed(2)));
        this.audio.setVolume(this.settings.volume);
        break;
      case 'sensitivity':
        this.settings.sensitivity = Math.max(0.4, Math.min(2.2, +(this.settings.sensitivity + dir * 0.2).toFixed(1)));
        this.input.sensitivity = this.settings.sensitivity;
        break;
      case 'vibration':
        this.settings.vibration = !this.settings.vibration;
        this.input.vibrationEnabled = this.settings.vibration;
        if (this.settings.vibration) this.input.pulseHeartbeat(0.5);
        break;
      case 'gamma':
        this.settings.gamma = Math.max(0.75, Math.min(1.5, +(this.settings.gamma + dir * 0.05).toFixed(2)));
        break;
      case 'hints':
        this.settings.hints = !this.settings.hints;
        break;
      case 'goreBlur':
        this.settings.goreBlur = !this.settings.goreBlur;
        break;
      case 'language':
        this.settings.language = this.settings.language === 'fr' ? 'en' : 'fr';
        this._applyLanguage();
        break;
    }
    this._renderOptionsValues();
    this._saveSettings();
  }

  _startGame(loadCheckpoint = false) {
    this.dom.blackout.classList.remove('clear');
    this.dom.mainMenu.classList.remove('active');

    setTimeout(() => {
      this.dom.mainMenu.classList.add('hidden');
      this.audio.setMode('game');

      if (loadCheckpoint && this.saveData) {
        this.gameScene.restoreSaveState(this.saveData);
        this.mode = 'playing';
        this.dom.hud.classList.remove('hidden');
        this.dom.blackout.classList.add('clear');
      } else {
        // ACT 1: Launch Normal World Hospital Prologue (Dr. Vasseur, Elena, Chicken & Spider blood, NÉCROLYSE-X9 -> Transformation -> Act 2!)
        this.prologueScene.reset();
        this.mode = 'prologue';
        this.dom.hud.classList.remove('hidden');
        this.dom.blackout.classList.add('clear');
      }
    }, 850);
  }

  _transitionFromPrologueToAct2() {
    this.dom.trailerOverlay.classList.add('hidden');
    this.dom.trailerCard.classList.add('hidden');
    this.gameScene.resetNewGame();
    this.mode = 'playing';
    this.dom.hud.classList.remove('hidden');
    this.audio.setMode('game');
    this.audio.playDistantSlam({ x: 18, y: 1.5, z: 16 });
    this.input.pulseThud(0.5);
  }

  _startEndingCinematic(endingKey, stats) {
    this.pendingEndingStats = stats;
    this.mode = 'ending_cinematic';
    this.input.exitPointerLock();
    this.dom.hud.classList.add('hidden');
    this.dom.lockerSlats.classList.add('hidden');
    this.dom.trailerOverlay.classList.remove('hidden');
    this.dom.trailerCard.classList.add('hidden');
    this.endingScene.start(endingKey);
  }

  _showEndingSummary(endingKey) {
    this.dom.trailerOverlay.classList.add('hidden');
    this.mode = 'ending';
    this.audio.setTerrorLevel(0);

    const endInfo = this.t().endings[endingKey] || this.t().endings.neutral_escape;
    const stats = this.pendingEndingStats || { timeSec: 0, notesFound: 0, life: 100, power: 55, brain: 100 };
    const mins = Math.floor(stats.timeSec / 60);
    const secs = String(stats.timeSec % 60).padStart(2, '0');
    const isFr = this.settings.language === 'fr';

    this.dom.endingTag.textContent = endInfo.tag;
    this.dom.endingTitle.textContent = endInfo.title;
    this.dom.endingText.textContent = endInfo.text;
    this.dom.endingStats.textContent = isFr
      ? `TEMPS : ${mins}m ${secs}s  •  VIE ${stats.life}%  •  FORCE ${stats.power}%  •  ESPRIT ${stats.brain}%  •  NOTES ${stats.notesFound}/4`
      : `TIME: ${mins}m ${secs}s  •  LIFE ${stats.life}%  •  POWER ${stats.power}%  •  BRAIN ${stats.brain}%  •  NOTES ${stats.notesFound}/4`;

    this.dom.endingOverlay.classList.remove('hidden');
  }

  _finishIntro() {
    this.dom.introOverlay.classList.add('hidden');
    this.dom.hud.classList.remove('hidden');
    this.mode = 'playing';
    this.audio.playDistantSlam({ x: 18, y: 1.5, z: 16 });
    this.input.pulseThud(0.45);
  }

  _openNote(noteKey) {
    const note = this.t().notes[noteKey];
    if (!note) return;
    this.mode = 'note';
    this.input.exitPointerLock();
    this.dom.noteTitle.textContent = note.title;
    this.dom.noteDate.textContent = note.date;
    this.dom.noteBody.textContent = note.body;
    this.dom.noteOverlay.classList.remove('hidden');
  }

  _closeNote() {
    if (this.mode !== 'note') return;
    this.audio.playPaperRustle();
    this.gameScene.hands.setReadingPaper(false);
    this.dom.noteOverlay.classList.add('hidden');
    this.mode = 'playing';
  }

  _openJournal(data) {
    this.mode = 'journal';
    this.input.exitPointerLock();
    const isFr = this.settings.language === 'fr';
    document.getElementById('journal-title').textContent = isFr ? 'CARNET — PAVILLON 04' : 'JOURNAL — WARD 04';
    document.getElementById('journal-obj-heading').textContent = isFr ? 'OBJECTIF' : 'OBJECTIVE';
    document.getElementById('journal-inv-heading').textContent = isFr ? 'OBJETS SUR VOUS' : 'CARRIED ITEMS';
    document.getElementById('journal-notes-heading').textContent = isFr ? 'NOTES TROUVÉES' : 'DOCUMENTS FOUND';

    this.dom.journalObjective.textContent = data.objective;
    this.dom.journalItems.innerHTML = data.items.length
      ? data.items.map((it) => `<div>— ${it}</div>`).join('')
      : `<div>${isFr ? 'Aucun objet' : 'None'}</div>`;
    this.dom.journalNotes.innerHTML = data.notes.length
      ? data.notes
          .map((n) => `<div class="journal-note-entry"><strong>${n.title}</strong><br/>${n.date}</div>`)
          .join('')
      : `<div>${isFr ? 'Aucune note trouvée' : 'No notes recovered yet'}</div>`;

    this.dom.journalOverlay.classList.remove('hidden');
  }

  _closeJournal() {
    if (this.mode !== 'journal') return;
    this.audio.playPaperRustle();
    this.dom.journalOverlay.classList.add('hidden');
    this.mode = 'playing';
  }

  _enterPause() {
    this._modeBeforePause = this.mode;
    this.mode = 'paused';
    this.pauseSubState = 'root';
    this.pauseIndex = 0;
    this.input.exitPointerLock();
    this.dom.pauseControlsView.classList.add('hidden');
    this.dom.pauseNav.classList.remove('hidden');
    this.dom.pauseOverlay.classList.remove('hidden');
    this._refreshPauseSelection();
    this.audio.playMenuTick();
  }

  _exitPause() {
    this.dom.pauseOverlay.classList.add('hidden');
    this.mode = this._modeBeforePause || 'playing';
    this.audio.playMenuTick();
  }

  _activatePauseItem() {
    const action = this.dom.pauseItems[this.pauseIndex]?.dataset.pause;
    this.audio.playMenuConfirm();
    this.input.pulseClick(0.25);

    if (action === 'resume') {
      this._exitPause();
    } else if (action === 'controls') {
      this.pauseSubState = 'controls';
      this.dom.pauseNav.classList.add('hidden');
      this.dom.pauseControlsView.classList.remove('hidden');
    } else if (action === 'restart') {
      this.dom.pauseOverlay.classList.add('hidden');
      if (this.saveData) this.gameScene.restoreSaveState(this.saveData);
      else this.gameScene.resetNewGame();
      this.mode = 'playing';
    } else if (action === 'menu') {
      this._returnToMainMenu();
    }
  }

  _enterDeathScreen() {
    this.mode = 'dead';
    this.deathIndex = 0;
    this.input.exitPointerLock();
    this.dom.hud.classList.add('hidden');
    this.dom.lockerSlats.classList.add('hidden');
    const quotes = this.t().deathQuotes;
    this.dom.deathQuote.textContent = quotes[Math.floor(Math.random() * quotes.length)];
    this.dom.deathOverlay.classList.remove('hidden');
    this._refreshDeathSelection();
    this.audio.setTerrorLevel(0.18);
  }

  _activateDeathItem() {
    const action = this.dom.deathItems[this.deathIndex]?.dataset.death;
    this.audio.playMenuConfirm();
    if (action === 'retry') {
      this.dom.deathOverlay.classList.add('hidden');
      if (this.saveData) this.gameScene.restoreSaveState(this.saveData);
      else this.gameScene.resetNewGame();
      this.dom.hud.classList.remove('hidden');
      this.mode = 'playing';
    } else {
      this._returnToMainMenu();
    }
  }

  _enterEndingScreen(stats) {
    this.mode = 'ending';
    this.input.exitPointerLock();
    this.dom.hud.classList.add('hidden');
    this.dom.lockerSlats.classList.add('hidden');
    this.audio.setTerrorLevel(0);

    const mins = Math.floor(stats.timeSec / 60);
    const secs = String(stats.timeSec % 60).padStart(2, '0');
    const isFr = this.settings.language === 'fr';
    this.dom.endingText.textContent = this.t().endingText;
    this.dom.endingStats.textContent = isFr
      ? `TEMPS DE SURVIE : ${mins}m ${secs}s  •  DOCUMENTS : ${stats.notesFound}/4`
      : `SURVIVAL TIME: ${mins}m ${secs}s  •  DOCUMENTS: ${stats.notesFound}/4`;

    this.dom.endingOverlay.classList.remove('hidden');
  }

  _returnToMainMenu() {
    this.dom.blackout.classList.remove('clear');
    this.input.exitPointerLock();
    setTimeout(() => {
      this.dom.pauseOverlay.classList.add('hidden');
      this.dom.deathOverlay.classList.add('hidden');
      this.dom.endingOverlay.classList.add('hidden');
      this.dom.hud.classList.add('hidden');
      this.dom.lockerSlats.classList.add('hidden');
      this.dom.noteOverlay.classList.add('hidden');
      this.dom.journalOverlay.classList.add('hidden');

      this.mode = 'menu';
      this.menuSubState = 'root';
      this._setGoreVeil(false);
      this.bloodOverlay.clear();
      this.menuScene.resetIdle();
      this.dom.trailerOverlay.classList.add('hidden');
      this.dom.optionsPanel.classList.add('hidden');
      this.dom.controlsPanel.classList.add('hidden');
      this.dom.menuNav.classList.remove('hidden');
      this.dom.mainMenu.classList.remove('hidden');
      this.dom.mainMenu.classList.add('active');
      this.audio.setMode('menu');
      this._updateContinueAvailability();
      this._renderFooterPrompts();
      this.dom.blackout.classList.add('clear');
    }, 650);
  }

  _updateGameplayHud(state) {
    // Hiding slats visual overlay
    this.dom.lockerSlats.classList.toggle('hidden', !state.hiding);

    // Terror peripheral darkness pulse
    this.dom.terrorVignette.style.opacity = String(0.75 + state.terror * 0.25);

    // Subtle pointer hint only if mouse-playing unlocked without connected gamepad
    const showPtrHint = !this.input.connected && !this.input.pointerLocked && this.mode === 'playing';
    this.dom.pointerHint.classList.toggle('hidden', !showPtrHint);

    // Contextual PS5 button prompt
    if (state.target) {
      this.dom.reticle.classList.add('interactive');
      this.dom.interactPrompt.classList.remove('hidden');
      this.dom.interactBtnIcon.innerHTML = ps5Icon(state.target.icon);
      this.dom.interactText.textContent = state.target.text;
      if (state.target.isHold) {
        this.dom.interactHoldBar.classList.remove('hidden');
        this.dom.interactHoldFill.style.width = `${Math.round(state.exitHoldProgress * 100)}%`;
      } else {
        this.dom.interactHoldBar.classList.add('hidden');
      }
    } else {
      this.dom.reticle.classList.remove('interactive');
      this.dom.interactPrompt.classList.add('hidden');
    }

    // Subtitles, Prologue Objective Banner & Survival Vital Strip (VIE / FORCE / ESPRIT)
    if (state.subtitle) {
      this.dom.subtitleBox.classList.remove('hidden');
      this.dom.subtitleBox.textContent = state.subtitle;
    } else {
      this.dom.subtitleBox.classList.add('hidden');
    }

    if (state.objectiveBanner) {
      this.dom.objectiveBanner.classList.remove('hidden');
      this.dom.objectiveBanner.textContent = state.objectiveBanner;
    } else {
      this.dom.objectiveBanner.classList.add('hidden');
    }

    if (state.showVitals && state.vitals) {
      this.dom.vitalStrip.classList.remove('hidden');
      this.dom.vitalLifeFill.style.width = `${Math.max(0, Math.min(100, state.vitals.life))}%`;
      this.dom.vitalPowerFill.style.width = `${Math.max(0, Math.min(100, state.vitals.power))}%`;
      this.dom.vitalBrainFill.style.width = `${Math.max(0, Math.min(100, state.vitals.brain))}%`;
    } else {
      this.dom.vitalStrip.classList.add('hidden');
    }

    // Hold Breath diegetic bar (visible only while holding breath or recovering below 95%)
    const showBreath = state.holdingBreath || state.breath < 0.96;
    this.dom.breathIndicator.classList.toggle('hidden', !showBreath);
    this.dom.breathFill.style.width = `${Math.round(state.breath * 100)}%`;

    // Dynamo Battery diegetic bar (visible only when flashlight battery dips below 32%)
    const showBat = state.hasFlashlight && state.battery < 0.34;
    this.dom.batteryIndicator.classList.toggle('hidden', !showBat);
    this.dom.batteryFill.style.width = `${Math.round(state.battery * 100)}%`;
  }

  _handleUiInput(dt) {
    const nav = this.input.getMenuNav();

    // Auto-unlock audio on first PS5 controller button press too!
    if (!this.audioUnlocked && this.input.anyInputJustPressed()) {
      if (this.audio.unlock()) {
        this.audioUnlocked = true;
        this.audio.setMode(this.mode === 'menu' ? 'menu' : this.mode === 'trailer' ? 'trailer' : 'game');
        this.dom.audioHint.classList.add('hidden');
      }
    }

    if (this.mode === 'boot') {
      if (this.input.anyInputJustPressed()) {
        this.dom.bootSplash.classList.add('hidden');
        this._startTrailerIntro();
      }
      return;
    }

    if (this.mode === 'trailer') {
      if (this.input.justPressed('circle') || this.input.justPressed('options')) {
        this._enterMainMenuFromTrailer(true);
      }
      return;
    }

    if (this.mode === 'ending_cinematic') {
      if (this.input.justPressed('circle')) {
        this.endingScene.t = this.endingScene.duration;
      }
      return;
    }

    if (this.mode === 'menu') {
      if (this.menuSubState === 'root') {
        if (nav === 'up' || nav === 'down') {
          const dir = nav === 'down' ? 1 : -1;
          let tries = 0;
          do {
            this.menuIndex = (this.menuIndex + dir + this.dom.menuItems.length) % this.dom.menuItems.length;
            tries++;
          } while (this.dom.menuItems[this.menuIndex].classList.contains('disabled') && tries < 6);
          this._refreshMenuSelection();
          this.audio.playMenuTick();
          this.input.pulseClick(0.14);
        }
        if (this.input.justPressed('cross')) {
          this._activateMenuItem();
        }
      } else if (this.menuSubState === 'options') {
        if (nav === 'up' || nav === 'down') {
          const dir = nav === 'down' ? 1 : -1;
          this.optionsIndex = (this.optionsIndex + dir + this.dom.optionRows.length) % this.dom.optionRows.length;
          this._refreshOptionsSelection();
          this.audio.playMenuTick();
          this.input.pulseClick(0.12);
        }
        const cur = this.dom.optionRows[this.optionsIndex];
        if ((nav === 'left' || nav === 'right') && cur && cur.dataset.option) {
          this._adjustOption(cur.dataset.option, nav === 'right' ? 1 : -1);
        }
        if (this.input.justPressed('cross')) {
          if (cur.dataset.action === 'back-from-sub') this._closeMenuSubpanel();
          else this._adjustOption(cur.dataset.option, 1);
        }
        if (this.input.justPressed('circle')) {
          this._closeMenuSubpanel();
        }
      } else if (this.menuSubState === 'controls') {
        if (this.input.justPressed('circle') || this.input.justPressed('cross')) {
          this._closeMenuSubpanel();
        }
      }
      return;
    }

    if (this.mode === 'intro') {
      this.introTimer -= dt;
      if (this.introTimer <= 0 || (this.introTimer < 4.2 && this.input.justPressed('cross'))) {
        this._finishIntro();
      }
      return;
    }

    if (this.mode === 'playing' || this.mode === 'prologue') {
      if (this.input.justPressed('options')) {
        this._enterPause();
      }
      return;
    }

    if (this.mode === 'note') {
      if (this.input.justPressed('circle') || this.input.justPressed('cross') || this.input.justPressed('options')) {
        this._closeNote();
      }
      return;
    }

    if (this.mode === 'journal') {
      if (
        this.input.justPressed('circle') ||
        this.input.justPressed('touchpad') ||
        this.input.justPressed('options')
      ) {
        this._closeJournal();
      }
      return;
    }

    if (this.mode === 'paused') {
      if (this.pauseSubState === 'controls') {
        if (this.input.justPressed('circle') || this.input.justPressed('cross')) {
          this.pauseSubState = 'root';
          this.dom.pauseControlsView.classList.add('hidden');
          this.dom.pauseNav.classList.remove('hidden');
          this.audio.playMenuTick();
        }
        return;
      }
      if (this.input.justPressed('options') || this.input.justPressed('circle')) {
        this._exitPause();
        return;
      }
      if (nav === 'up' || nav === 'down') {
        const dir = nav === 'down' ? 1 : -1;
        this.pauseIndex = (this.pauseIndex + dir + this.dom.pauseItems.length) % this.dom.pauseItems.length;
        this._refreshPauseSelection();
        this.audio.playMenuTick();
        this.input.pulseClick(0.12);
      }
      if (this.input.justPressed('cross')) {
        this._activatePauseItem();
      }
      return;
    }

    if (this.mode === 'dead') {
      if (nav === 'left' || nav === 'right' || nav === 'up' || nav === 'down') {
        this.deathIndex = (this.deathIndex + 1) % this.dom.deathItems.length;
        this._refreshDeathSelection();
        this.audio.playMenuTick();
      }
      if (this.input.justPressed('cross')) {
        this._activateDeathItem();
      } else if (this.input.justPressed('circle')) {
        this._returnToMainMenu();
      }
      return;
    }

    if (this.mode === 'ending') {
      if (this.input.justPressed('cross') || this.input.justPressed('circle')) {
        this._returnToMainMenu();
      }
    }
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.totalTime += dt;

    if (this.saveBannerTimer > 0) {
      this.saveBannerTimer -= dt;
      if (this.saveBannerTimer <= 0) {
        this.dom.saveIndicator.classList.add('hidden');
      }
    }

    this.input.update(dt);
    this._handleUiInput(dt);
    this.bloodOverlay.update(dt);

    if (this.mode === 'trailer') {
      const fx = this.trailerScene.update(dt);
      this.post.render(this.trailerScene.scene, this.trailerScene.camera, {
        time: this.totalTime,
        gamma: this.settings.gamma,
        aberration: fx.aberration,
        terror: fx.terror,
        glitch: fx.glitch,
        redPulse: fx.redPulse,
      });
    } else if (this.mode === 'ending_cinematic') {
      const fx = this.endingScene.update(dt);
      this.post.render(this.endingScene.scene, this.endingScene.camera, {
        time: this.totalTime,
        gamma: this.settings.gamma,
        aberration: fx.aberration,
        terror: fx.terror,
        glitch: fx.glitch,
        redPulse: fx.redPulse,
      });
    } else if (this.mode === 'prologue') {
      const fx = this.prologueScene.update(dt);
      this.post.render(this.prologueScene.scene, this.prologueScene.camera, {
        time: this.totalTime,
        gamma: this.settings.gamma,
        aberration: fx.aberration,
        terror: fx.terror,
        glitch: fx.glitch,
        redPulse: fx.redPulse,
        exposure: fx.exposure ?? 1.0,
      });
    } else if (this.mode === 'menu' || this.mode === 'boot') {
      const fx = this.menuScene.update(dt);
      this.post.render(this.menuScene.scene, this.menuScene.camera, {
        time: this.totalTime,
        gamma: this.settings.gamma,
        aberration: fx.aberration,
        terror: fx.terror,
        glitch: fx.glitch,
        redPulse: 0,
      });
    } else {
      let fx = { aberration: 0.0022, terror: 0.08, glitch: 0, redPulse: 0 };
      if (this.mode === 'playing') {
        fx = this.gameScene.update(dt);
      }
      this.post.render(this.gameScene.scene, this.gameScene.camera, {
        time: this.totalTime,
        gamma: this.settings.gamma,
        aberration: fx.aberration,
        terror: fx.terror,
        glitch: fx.glitch,
        redPulse: fx.redPulse,
      });
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new VeilleApp();
});
