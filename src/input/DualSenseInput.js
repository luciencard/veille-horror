/**
 * Bulletproof PS5 DualSense Controller + Keyboard/Mouse Unified Input Driver.
 * Supports:
 * - Standard Gamepad API mapping (DualSense USB & Chromium Bluetooth)
 * - Raw Sony DualSense HID mapping fallback (Windows/Linux BT unmapped HID)
 * - DualSense haptic feedback (dual-rumble heartbeat, clicks, slams, terror)
 * - Smooth analog stick curves, deadzones, and menu auto-repeat navigation
 */

const DEADZONE = 0.14;
const LOOK_DEADZONE = 0.12;

export class DualSenseInput {
  constructor() {
    this.connected = false;
    this.isDualSense = false;
    this.gamepadIndex = null;
    this.gamepadName = '';
    this.vibrationEnabled = true;
    this.sensitivity = 1.0;

    // Unified logical button states
    this.buttons = {};
    this.prevButtons = {};

    // Axes
    this.moveX = 0;
    this.moveY = 0;
    this.lookX = 0;
    this.lookY = 0;
    this.l2Value = 0;
    this.r2Value = 0;

    // Keyboard & mouse states
    this.keys = new Set();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.pointerLocked = false;
    this.mouseButtons = new Set();
    this.usingGamepad = false;

    // Menu directional repeat
    this._navHoldDir = null;
    this._navTimer = 0;
    this._heartbeatTimeout = null;
    this._statusListeners = new Set();

    this._bindEvents();
  }

  onStatusChange(cb) {
    this._statusListeners.add(cb);
    cb(this.getStatus());
  }

  getStatus() {
    return {
      connected: this.connected,
      isDualSense: this.isDualSense,
      name: this.gamepadName,
      usingGamepad: this.usingGamepad,
    };
  }

  _emitStatus() {
    const s = this.getStatus();
    this._statusListeners.forEach((cb) => cb(s));
  }

  _bindEvents() {
    window.addEventListener('gamepadconnected', (e) => {
      const gp = e.gamepad;
      this.gamepadIndex = gp.index;
      this.connected = true;
      this.gamepadName = gp.id || 'Controller';
      this.isDualSense = /dualsense|054c|0ce6|ps5|wireless controller|sony/i.test(this.gamepadName);
      this.usingGamepad = true;
      this._emitStatus();
      this.pulseClick(0.35);
    });

    window.addEventListener('gamepaddisconnected', (e) => {
      if (e.gamepad.index === this.gamepadIndex) {
        this.gamepadIndex = null;
        this.connected = false;
        this.isDualSense = false;
        this.gamepadName = '';
        this._emitStatus();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseButtons.clear();
    });

    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement) {
        this.mouseDeltaX += e.movementX;
        this.mouseDeltaY += e.movementY;
      }
    });

    window.addEventListener('mousedown', (e) => {
      this.mouseButtons.add(e.button);
    });

    window.addEventListener('mouseup', (e) => {
      this.mouseButtons.delete(e.button);
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = Boolean(document.pointerLockElement);
    });
  }

  requestPointerLock(canvas) {
    if (!this.pointerLocked && canvas && canvas.requestPointerLock) {
      try {
        const res = canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Ignore browser gesture/sandbox requirement errors
      }
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore
      }
    }
  }

  _getActiveGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (this.gamepadIndex !== null && pads[this.gamepadIndex]) {
      return pads[this.gamepadIndex];
    }
    for (const gp of pads) {
      if (gp && gp.connected) {
        this.gamepadIndex = gp.index;
        this.connected = true;
        this.gamepadName = gp.id || 'Controller';
        this.isDualSense = /dualsense|054c|0ce6|ps5|wireless controller|sony/i.test(this.gamepadName);
        this._emitStatus();
        return gp;
      }
    }
    if (this.connected) {
      this.connected = false;
      this.gamepadIndex = null;
      this._emitStatus();
    }
    return null;
  }

  _applyStickCurve(val, deadzone) {
    const mag = Math.abs(val);
    if (mag < deadzone) return 0;
    const norm = (mag - deadzone) / (1 - deadzone);
    // Smooth quadratic blend for organic console feel
    const curved = norm * (0.45 + 0.55 * norm);
    return Math.sign(val) * Math.min(1, curved);
  }

  _readDualSenseRawHat(axisVal) {
    // Raw Sony HID D-Pad hat switch on axis 9
    // -1.0 = Up, -0.71 = Up-Right, -0.43 = Right, -0.14 = Down-Right,
    // +0.14 = Down, +0.43 = Down-Left, +0.71 = Left, +1.0 = Up-Left, >1.1 = Neutral
    if (axisVal === undefined || axisVal > 1.08 || axisVal < -1.08) {
      return { up: false, down: false, left: false, right: false };
    }
    return {
      up: axisVal <= -0.65 || axisVal >= 0.85,
      right: axisVal >= -0.8 && axisVal <= -0.05,
      down: axisVal >= -0.25 && axisVal <= 0.55,
      left: axisVal >= 0.35 && axisVal <= 1.05,
    };
  }

  update(dt) {
    this.prevButtons = { ...this.buttons };

    const next = {
      cross: false,
      circle: false,
      square: false,
      triangle: false,
      l1: false,
      r1: false,
      l2: false,
      r2: false,
      l3: false,
      r3: false,
      options: false,
      touchpad: false,
      dpadUp: false,
      dpadDown: false,
      dpadLeft: false,
      dpadRight: false,
    };

    let mx = 0;
    let my = 0;
    let lx = 0;
    let ly = 0;
    let l2v = 0;
    let r2v = 0;

    const gp = this._getActiveGamepad();
    if (gp) {
      const b = gp.buttons;
      const a = gp.axes;
      const pressed = (idx) => Boolean(b[idx] && (b[idx].pressed || b[idx].value > 0.45));
      const val = (idx) => (b[idx] ? b[idx].value : 0);

      if (gp.mapping === 'standard') {
        next.cross = pressed(0);
        next.circle = pressed(1);
        next.square = pressed(2);
        next.triangle = pressed(3);
        next.l1 = pressed(4);
        next.r1 = pressed(5);
        next.l2 = pressed(6);
        next.r2 = pressed(7);
        l2v = val(6);
        r2v = val(7);
        next.options = pressed(9);
        next.l3 = pressed(10);
        next.r3 = pressed(11);
        next.dpadUp = pressed(12);
        next.dpadDown = pressed(13);
        next.dpadLeft = pressed(14);
        next.dpadRight = pressed(15);
        next.touchpad = pressed(17) || pressed(8);

        mx = this._applyStickCurve(a[0] || 0, DEADZONE);
        my = this._applyStickCurve(a[1] || 0, DEADZONE);
        lx = this._applyStickCurve(a[2] || 0, LOOK_DEADZONE);
        ly = this._applyStickCurve(a[3] || 0, LOOK_DEADZONE);
      } else {
        // Raw Sony DualSense Bluetooth HID mapping fallback
        next.square = pressed(0);
        next.cross = pressed(1);
        next.circle = pressed(2);
        next.triangle = pressed(3);
        next.l1 = pressed(4);
        next.r1 = pressed(5);
        next.l2 = pressed(6);
        next.r2 = pressed(7);
        l2v = a[3] !== undefined ? (a[3] + 1) * 0.5 : val(6);
        r2v = a[4] !== undefined ? (a[4] + 1) * 0.5 : val(7);
        if (l2v > 0.35) next.l2 = true;
        if (r2v > 0.35) next.r2 = true;
        next.options = pressed(9);
        next.l3 = pressed(10);
        next.r3 = pressed(11);
        next.touchpad = pressed(13) || pressed(8);

        const hat = this._readDualSenseRawHat(a[9]);
        next.dpadUp = hat.up;
        next.dpadDown = hat.down;
        next.dpadLeft = hat.left;
        next.dpadRight = hat.right;

        mx = this._applyStickCurve(a[0] || 0, DEADZONE);
        my = this._applyStickCurve(a[1] || 0, DEADZONE);
        lx = this._applyStickCurve(a[2] || 0, LOOK_DEADZONE);
        ly = this._applyStickCurve(a[5] !== undefined ? a[5] : (a[3] || 0), LOOK_DEADZONE);
      }

      if (
        Math.abs(mx) > 0.1 || Math.abs(my) > 0.1 ||
        Math.abs(lx) > 0.1 || Math.abs(ly) > 0.1 ||
        Object.values(next).some(Boolean)
      ) {
        this.usingGamepad = true;
      }
    }

    // Merge Keyboard & Mouse seamlessly (works alongside PS5 controller at any instant)
    const k = (code) => this.keys.has(code);
    // Support both QWERTY (WASD) and AZERTY (ZQSD) French keyboards!
    const kbForward = k('KeyW') || k('KeyZ') || k('ArrowUp');
    const kbBack = k('KeyS') || k('ArrowDown');
    const kbLeft = k('KeyA') || k('KeyQ') || k('ArrowLeft');
    const kbRight = k('KeyD') || k('ArrowRight');

    if (kbForward || kbBack || kbLeft || kbRight) {
      if (kbForward) my -= 1;
      if (kbBack) my += 1;
      if (kbLeft) mx -= 1;
      if (kbRight) mx += 1;
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
    }

    if (k('KeyE') || k('Enter')) next.cross = true;
    if (k('KeyC') || k('ControlLeft') || k('Backspace')) next.circle = true;
    if (k('KeyR')) next.square = true;
    if (k('KeyF')) next.triangle = true;
    if (k('ShiftLeft') || k('ShiftRight')) next.l3 = true;
    if (k('Space') || this.mouseButtons.has(2)) {
      next.l2 = true;
      l2v = 1;
    }
    if (k('KeyX') || k('Digit1')) next.l1 = true;
    if (k('KeyV') || k('Digit2')) next.r1 = true;
    if (this.mouseButtons.has(0) && this.pointerLocked) {
      next.r2 = true;
      r2v = 1;
    }
    if (k('Escape') || k('KeyP')) next.options = true;
    if (k('Tab') || k('KeyJ')) next.touchpad = true;
    if (k('ArrowUp')) next.dpadUp = true;
    if (k('ArrowDown')) next.dpadDown = true;
    if (k('ArrowLeft')) next.dpadLeft = true;
    if (k('ArrowRight')) next.dpadRight = true;
    if (k('KeyB')) next.dpadDown = true;

    this.buttons = next;
    this.moveX = mx;
    this.moveY = my;
    this.l2Value = l2v;
    this.r2Value = r2v;

    // Combine right stick + mouse movement into smooth look delta (radians per frame)
    const stickSpeed = 2.25 * this.sensitivity;
    const mouseSpeed = 0.0022 * this.sensitivity;
    this.lookX = lx * stickSpeed * dt + this.mouseDeltaX * mouseSpeed;
    this.lookY = ly * stickSpeed * 0.85 * dt + this.mouseDeltaY * mouseSpeed;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;

    // Update menu directional repeat timer
    this._updateMenuNav(dt);
  }

  _updateMenuNav(dt) {
    this._menuNavEvent = null;
    let dir = null;
    if (this.buttons.dpadUp || this.moveY < -0.55) dir = 'up';
    else if (this.buttons.dpadDown || this.moveY > 0.55) dir = 'down';
    else if (this.buttons.dpadLeft || this.moveX < -0.55) dir = 'left';
    else if (this.buttons.dpadRight || this.moveX > 0.55) dir = 'right';

    if (dir !== this._navHoldDir) {
      this._navHoldDir = dir;
      this._navTimer = 0.34;
      if (dir) this._menuNavEvent = dir;
    } else if (dir) {
      this._navTimer -= dt;
      if (this._navTimer <= 0) {
        this._navTimer = 0.14;
        this._menuNavEvent = dir;
      }
    }
  }

  getMenuNav() {
    return this._menuNavEvent;
  }

  isHeld(btn) {
    return Boolean(this.buttons[btn]);
  }

  justPressed(btn) {
    return Boolean(this.buttons[btn] && !this.prevButtons[btn]);
  }

  anyInputJustPressed() {
    for (const key of Object.keys(this.buttons)) {
      if (this.buttons[key] && !this.prevButtons[key]) return true;
    }
    return false;
  }

  // ==================== DualSense Haptic Rumble ====================

  rumble(strongMagnitude = 0.5, weakMagnitude = 0.3, duration = 120) {
    if (!this.vibrationEnabled) return;
    const gp = this._getActiveGamepad();
    if (!gp || !gp.vibrationActuator || !gp.vibrationActuator.playEffect) return;
    try {
      gp.vibrationActuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: Math.max(20, Math.min(2000, duration)),
        weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
        strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
      });
    } catch {
      // Silently ignore unsupported browser contexts
    }
  }

  pulseClick(strength = 0.22) {
    this.rumble(strength * 0.35, strength, 42);
  }

  pulseThud(strength = 0.7) {
    this.rumble(strength, strength * 0.45, 190);
  }

  pulseHeartbeat(intensity = 0.45) {
    if (!this.vibrationEnabled) return;
    const s = Math.min(1, Math.max(0.08, intensity));
    // Authentic lub-dub double beat in DualSense motors
    this.rumble(s * 0.65, s * 0.3, 85);
    clearTimeout(this._heartbeatTimeout);
    this._heartbeatTimeout = setTimeout(() => {
      this.rumble(s * 0.9, s * 0.45, 110);
    }, 155);
  }

  pulseTerrorBurst(duration = 650) {
    this.rumble(1.0, 0.95, duration);
  }
}
