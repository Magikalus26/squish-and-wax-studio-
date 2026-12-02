/**
 * Synthétiseur ASMR procédural 100% Web Audio API (aucun fichier externe).
 * Conçu pour iOS Safari : déverrouillage au premier toucher et transitions douces sans clics.
 */

export class AsmrAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.unlocked = false;

    // Nœuds continus pour les textures ASMR
    this.squishBand = null;
    this.squishAir = null;
    this.squishGain = null;
    this.squishAirGain = null;

    this.butterFilter = null;
    this.butterGain = null;

    this.waxFilter = null;
    this.waxGain = null;

    this.noiseBuffer = null;
    this.lastCrackleTime = 0;
  }

  /**
   * Débloque l'AudioContext au premier geste tactile (indispensable sur iOS Safari).
   */
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this._buildNoiseBuffers();
      this._buildContinuousVoices();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.unlocked && this.ctx) {
      // Buffer silencieux d'un échantillon pour lever la restriction iOS Safari
      try {
        const silent = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = silent;
        src.connect(this.ctx.destination);
        src.start(0);
      } catch (_) {
        // Ignorer si déjà démarré
      }
      this.unlocked = true;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, now, 0.03);
    }
  }

  isMuted() {
    return this.muted;
  }

  _buildNoiseBuffers() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3; // 3 secondes de boucle fluide

    // Bruit blanc doux
    const white = this.ctx.createBuffer(1, length, sampleRate);
    const wData = white.getChannelData(0);
    for (let i = 0; i < length; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = white;

    // Bruit brun/velouté pour le beurre et la cire
    const brown = this.ctx.createBuffer(1, length, sampleRate);
    const bData = brown.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const r = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.045 * r) / 1.045;
      bData[i] = lastOut * 3.4;
    }
    this.brownBuffer = brown;
  }

  _buildContinuousVoices() {
    const createLoop = (buffer) => {
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.start(0);
      return src;
    };

    // 1. Voix Squishy : air qui s'échappe de la mousse (passe-bande + souffle fin)
    const squishSrc = createLoop(this.noiseBuffer);
    this.squishBand = this.ctx.createBiquadFilter();
    this.squishBand.type = 'bandpass';
    this.squishBand.frequency.value = 680;
    this.squishBand.Q.value = 2.2;

    this.squishGain = this.ctx.createGain();
    this.squishGain.gain.value = 0.0001;

    squishSrc.connect(this.squishBand);
    this.squishBand.connect(this.squishGain);
    this.squishGain.connect(this.masterGain);

    this.squishAir = this.ctx.createBiquadFilter();
    this.squishAir.type = 'bandpass';
    this.squishAir.frequency.value = 2350;
    this.squishAir.Q.value = 1.6;

    this.squishAirGain = this.ctx.createGain();
    this.squishAirGain.gain.value = 0.0001;

    squishSrc.connect(this.squishAir);
    this.squishAir.connect(this.squishAirGain);
    this.squishAirGain.connect(this.masterGain);

    // 2. Voix Beurre / Coupe : glissement doux et feutré basse fréquence
    const butterSrc = createLoop(this.brownBuffer);
    this.butterFilter = this.ctx.createBiquadFilter();
    this.butterFilter.type = 'lowpass';
    this.butterFilter.frequency.value = 260;
    this.butterFilter.Q.value = 1.4;

    this.butterGain = this.ctx.createGain();
    this.butterGain.gain.value = 0.0001;

    butterSrc.connect(this.butterFilter);
    this.butterFilter.connect(this.butterGain);
    this.butterGain.connect(this.masterGain);

    // 3. Voix Cire / Presse : frottement dense et feutré
    const waxSrc = createLoop(this.brownBuffer);
    this.waxFilter = this.ctx.createBiquadFilter();
    this.waxFilter.type = 'bandpass';
    this.waxFilter.frequency.value = 210;
    this.waxFilter.Q.value = 1.1;

    this.waxGain = this.ctx.createGain();
    this.waxGain.gain.value = 0.0001;

    waxSrc.connect(this.waxFilter);
    this.waxFilter.connect(this.waxGain);
    this.waxGain.connect(this.masterGain);
  }

  /**
   * Met à jour le son de mousse Squishy selon la vitesse et la profondeur d'écrasement.
   */
  updateSquish(speed, depth) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const clampedSpeed = Math.min(1, Math.max(0, speed));
    const clampedDepth = Math.min(1, Math.max(0, depth));
    const activity = Math.min(1, clampedSpeed * 0.78 + clampedDepth * 0.45);

    const freq = 420 + clampedSpeed * 900 + clampedDepth * 260;
    const gain = activity * 0.19;
    const airGain = activity * 0.055;

    this.squishBand.frequency.setTargetAtTime(freq, now, 0.04);
    this.squishBand.Q.setTargetAtTime(1.8 + clampedDepth * 1.4, now, 0.05);
    this.squishGain.gain.setTargetAtTime(gain, now, 0.035);
    this.squishAirGain.gain.setTargetAtTime(airGain, now, 0.04);
  }

  /**
   * Souffle très délicat lorsque la mousse à mémoire de forme regonfle.
   */
  triggerSquishRelease(intensity = 0.6) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1350, now + 0.36);
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    const peak = Math.min(0.08, 0.035 + intensity * 0.045);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(now, Math.random() * 1.5, 0.5);
  }

  /**
   * Son feutré basse fréquence pour la coupe du beurre ou le modelage crémeux.
   */
  updateButterSlice(speed, isKnife = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, Math.max(0, speed));

    const cutoff = isKnife ? 180 + s * 360 : 140 + s * 220;
    const gain = s * (isKnife ? 0.34 : 0.2);

    this.butterFilter.frequency.setTargetAtTime(cutoff, now, 0.035);
    this.butterGain.gain.setTargetAtTime(gain, now, 0.03);
  }

  /**
   * Son sourd + petits craquements subtils pour la cire pressée ou sculptée.
   */
  updateWaxPress(pressure, speed) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const p = Math.min(1, Math.max(0, pressure));
    const s = Math.min(1, Math.max(0, speed));

    const freq = 150 + s * 240 + p * 90;
    const gain = Math.min(0.28, (p * 0.14 + s * 0.18));
    this.waxFilter.frequency.setTargetAtTime(freq, now, 0.04);
    this.waxGain.gain.setTargetAtTime(gain, now, 0.035);

    // Micro-craquements cireux espacés de façon organique
    const crackleInterval = 0.065 + (1 - Math.min(1, p + s)) * 0.11;
    if ((p > 0.15 || s > 0.2) && now - this.lastCrackleTime > crackleInterval) {
      if (Math.random() < 0.65) {
        this._triggerWaxCrackle(0.25 + p * 0.5);
      }
      this.lastCrackleTime = now;
    }
  }

  _triggerWaxCrackle(strength = 0.5) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1900 + Math.random() * 2100;
    hp.Q.value = 3.2;

    const gain = this.ctx.createGain();
    const amp = 0.02 + strength * 0.045;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);

    src.start(now, Math.random() * 2.2, 0.045);
  }

  /**
   * Petit bruit sourd et satisfaisant lorsque le sceau se pose sur la matière.
   */
  triggerStampContact(isWax = true) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isWax ? 135 : 105, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.16);

    if (isWax) {
      this._triggerWaxCrackle(0.7);
    }
  }

  /**
   * Micro-son doux lorsqu'un copeau de beurre ou cire se détache de la lame.
   */
  triggerShavingPop() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const base = 240 + Math.random() * 90;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.055);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  /**
   * Petit "pop" kawaii rebondissant lors de la réinitialisation ou du changement d'objet.
   */
  triggerResetPop() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(430, now + 0.17);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  /**
   * Clic très léger façon marimba bois pour l'interface tactile.
   */
  triggerUiTap(pitch = 1) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(340 * pitch, now + 0.045);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /**
   * Coupe en douceur les voix continues dès que l'utilisateur relâche l'écran.
   */
  silenceContinuous() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.squishGain) this.squishGain.gain.setTargetAtTime(0.0001, now, 0.055);
    if (this.squishAirGain) this.squishAirGain.gain.setTargetAtTime(0.0001, now, 0.055);
    if (this.butterGain) this.butterGain.gain.setTargetAtTime(0.0001, now, 0.045);
    if (this.waxGain) this.waxGain.gain.setTargetAtTime(0.0001, now, 0.05);
  }
}
