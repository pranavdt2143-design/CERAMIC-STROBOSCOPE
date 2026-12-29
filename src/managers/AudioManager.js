/**
 * Zero-dependency Web Audio API synthesizer providing ambient kiln background
 * music, SFX, gear sounds, warning alarms, UI sounds, and victory/defeat stingers.
 */
export class AudioManager {
  constructor(eventBus = null) {
    this.events = eventBus;
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this._musicTimer = null;
    this._musicStep = 0;

    this._unlock = () => {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.35;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    };

    window.addEventListener('pointerdown', this._unlock, { passive: true });
    window.addEventListener('keydown', this._unlock, { passive: true });

    this._bindEvents();
  }

  _bindEvents() {
    if (!this.events) return;
    this.events.on('disc:launch', () => this.playDiscLaunch());
    this.events.on('disc:bounce', () => this.playDiscBounce());
    this.events.on('disc:hit', () => this.playStrobeFlash());
    this.events.on('stroboscope:activate', () => this.playStrobeActivate());
    this.events.on('gear:freeze', () => this.playGearFreeze());
    this.events.on('gear:miss', () => this.playGearMiss());
    this.events.on('gear:resume', () => this.playGearResume());
    this.events.on('hazard:crack', () => this.playWarningAlarm());
    this.events.on('hazard:shadow', () => this.playDamage());
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        this.muted ? 0 : 0.35,
        this.ctx.currentTime
      );
    }
    return this.muted;
  }

  _tone(freq, duration, type = 'sine', volume = 0.25, slideTo = null) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration);
  }

  // --- Background music (ambient kiln pulse) ---
  startMusic() {
    if (this._musicTimer) return;
    const scale = [110, 130.81, 146.83, 164.81, 196.0, 146.83, 130.81, 98.0];
    this._musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const note = scale[this._musicStep % scale.length];
      this._tone(note, 0.75, 'triangle', 0.08, note * 0.99);
      if (this._musicStep % 2 === 0) {
        this._tone(note / 2, 1.1, 'sine', 0.09);
      }
      this._musicStep += 1;
    }, 650);
  }

  stopMusic() {
    if (this._musicTimer) {
      window.clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }

  // --- Sound effects ---
  playDiscLaunch() {
    this._tone(420, 0.14, 'sawtooth', 0.16, 780);
  }

  playDiscBounce() {
    this._tone(520, 0.09, 'square', 0.12, 260);
  }

  playStrobeFlash() {
    this._tone(960, 0.18, 'triangle', 0.22, 320);
  }

  playStrobeActivate() {
    this._tone(523.25, 0.16, 'sine', 0.22);
    setTimeout(() => this._tone(659.25, 0.18, 'sine', 0.22), 70);
    setTimeout(() => this._tone(783.99, 0.28, 'triangle', 0.25), 140);
  }

  playInteract() {
    this._tone(340, 0.09, 'triangle', 0.16, 480);
  }

  // --- Gear sounds ---
  playGearFreeze() {
    this._tone(880, 0.14, 'triangle', 0.24, 1320);
    setTimeout(() => this._tone(1174.66, 0.22, 'sine', 0.18), 60);
  }

  playGearMiss() {
    this._tone(180, 0.2, 'sawtooth', 0.18, 110);
  }

  playGearResume() {
    this._tone(220, 0.16, 'square', 0.1, 310);
  }

  // --- Warning alarms & damage ---
  playWarningAlarm() {
    this._tone(660, 0.12, 'sawtooth', 0.14, 580);
    setTimeout(() => this._tone(660, 0.12, 'sawtooth', 0.14, 580), 160);
  }

  playDamage() {
    this._tone(210, 0.28, 'sawtooth', 0.26, 75);
  }

  // --- UI sounds ---
  playUIClick() {
    this._tone(600, 0.06, 'sine', 0.14, 720);
  }

  playUIPause() {
    this._tone(440, 0.1, 'triangle', 0.16, 330);
  }

  // --- Victory & defeat stingers ---
  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this._tone(n, 0.28, 'triangle', 0.24), i * 110);
    });
  }

  playDefeat() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      setTimeout(() => this._tone(n, 0.34, 'sawtooth', 0.18, n * 0.94), i * 140);
    });
  }

  destroy() {
    this.stopMusic();
    window.removeEventListener('pointerdown', this._unlock);
    window.removeEventListener('keydown', this._unlock);
  }
}
