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
    this.squishLow = null;
    this.squishAir = null;
    this.squishGain = null;
    this.squishAirGain = null;

    this.butterFilter = null;
    this.butterGain = null;

    this.waxFilter = null;
    this.waxGain = null;

    this.noiseBuffer = null;
    this.pinkBuffer = null;
    this.brownBuffer = null;
    this.lastCrackleTime = 0;
    this.lastStressTime = 0;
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
      this.masterGain.gain.value = this.muted ? 0 : 0.88;
      this.masterGain.connect(this.ctx.destination);

      this._buildNoiseBuffers();
      this._buildContinuousVoices();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.unlocked && this.ctx) {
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
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.88, now, 0.03);
    }
  }

  isMuted() {
    return this.muted;
  }

  _buildNoiseBuffers() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3; // 3 secondes fluides

    // Bruit blanc sec (pour les craquements haute fréquence de la cire givrée)
    const white = this.ctx.createBuffer(1, length, sampleRate);
    const wData = white.getChannelData(0);
    for (let i = 0; i < length; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = white;

    // Bruit rose feutré (idéal pour l'air de la mousse squishy sans agressivité)
    const pink = this.ctx.createBuffer(1, length, sampleRate);
    const pData = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const r = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + r * 0.0555179;
      b1 = 0.99332 * b1 + r * 0.0750759;
      b2 = 0.96900 * b2 + r * 0.1538520;
      b3 = 0.86650 * b3 + r * 0.3104856;
      b4 = 0.55000 * b4 + r * 0.5329522;
      b5 = -0.7616 * b5 - r * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + r * 0.5362) * 0.12;
      b6 = r * 0.115926;
    }
    this.pinkBuffer = pink;

    // Bruit brun velouté (pour la coupe du beurre et la cire tiède)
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

    // 1. Voix Squishy très feutrée : souffle d'air doux proportionnel à l'enfoncement
    const squishSrc = createLoop(this.pinkBuffer);
    this.squishLow = this.ctx.createBiquadFilter();
    this.squishLow.type = 'bandpass';
    this.squishLow.frequency.value = 460;
    this.squishLow.Q.value = 1.6;

    this.squishGain = this.ctx.createGain();
    this.squishGain.gain.value = 0.0001;

    squishSrc.connect(this.squishLow);
    this.squishLow.connect(this.squishGain);
    this.squishGain.connect(this.masterGain);

    this.squishAir = this.ctx.createBiquadFilter();
    this.squishAir.type = 'bandpass';
    this.squishAir.frequency.value = 1480;
    this.squishAir.Q.value = 2.0;

    this.squishAirGain = this.ctx.createGain();
    this.squishAirGain.gain.value = 0.0001;

    squishSrc.connect(this.squishAir);
    this.squishAir.connect(this.squishAirGain);
    this.squishAirGain.connect(this.masterGain);

    // 2. Voix Beurre / Coupe : glissement doux et feutré basse fréquence
    const butterSrc = createLoop(this.brownBuffer);
    this.butterFilter = this.ctx.createBiquadFilter();
    this.butterFilter.type = 'lowpass';
    this.butterFilter.frequency.value = 250;
    this.butterFilter.Q.value = 1.3;

    this.butterGain = this.ctx.createGain();
    this.butterGain.gain.value = 0.0001;

    butterSrc.connect(this.butterFilter);
    this.butterFilter.connect(this.butterGain);
    this.butterGain.connect(this.masterGain);

    // 3. Voix Cire tiède / Presse : frottement dense et feutré
    const waxSrc = createLoop(this.brownBuffer);
    this.waxFilter = this.ctx.createBiquadFilter();
    this.waxFilter.type = 'bandpass';
    this.waxFilter.frequency.value = 200;
    this.waxFilter.Q.value = 1.1;

    this.waxGain = this.ctx.createGain();
    this.waxGain.gain.value = 0.0001;

    waxSrc.connect(this.waxFilter);
    this.waxFilter.connect(this.waxGain);
    this.waxGain.connect(this.masterGain);
  }

  /**
   * Son Squishy feutré : air qui s'échappe de la mousse proportionnellement à l'enfoncement.
   */
  updateSquish(speed, depth, isTaba = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, Math.max(0, speed));
    const d = Math.min(1, Math.max(0, depth));

    // Proportionnel à l'enfoncement (d) et modulé en douceur par la vitesse (s)
    const activity = Math.min(1, d * 0.72 + s * 0.38);

    // Plus sourd et doux pour la mousse, légèrement plus gélatineux pour le Taba
    const baseFreq = isTaba ? 320 : 380;
    const freq = baseFreq + d * 340 + s * 420;
    const airFreq = isTaba ? 1150 + s * 450 : 1420 + d * 480;

    const gain = activity * (isTaba ? 0.16 : 0.24);
    const airGain = activity * (isTaba ? 0.035 : 0.075);

    this.squishLow.frequency.setTargetAtTime(freq, now, 0.045);
    this.squishLow.Q.setTargetAtTime(isTaba ? 2.4 : 1.45 + d * 0.8, now, 0.05);
    this.squishGain.gain.setTargetAtTime(gain, now, 0.04);

    this.squishAir.frequency.setTargetAtTime(airFreq, now, 0.05);
    this.squishAirGain.gain.setTargetAtTime(airGain, now, 0.045);
  }

  /**
   * Souffle très feutré lorsque la mousse slow-rise regonfle lentement, ou léger "blop" gel pour Taba.
   */
  triggerSquishRelease(intensity = 0.6, isTaba = false) {
    if (!this.ctx || this.muted || !this.pinkBuffer) return;
    const now = this.ctx.currentTime;

    if (isTaba) {
      // Petit rebond élastique doux du gel silicone Taba
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(225, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.14);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.065 * Math.min(1, 0.4 + intensity), now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.2);
      return;
    }

    // Long soupir d'air très feutré pour le slow-rise
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(360, now);
    filter.frequency.exponentialRampToValueAtTime(860, now + 0.7);
    filter.Q.value = 1.9;

    const gain = this.ctx.createGain();
    const peak = Math.min(0.09, 0.03 + intensity * 0.05);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 1.4, 0.9);
  }

  /**
   * Son sec et croustillant haute fréquence lorsque les écailles de cire givrée se brisent !
   */
  triggerWaxCrack(shardCount = 3, layers = 2) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const thicknessBoost = 0.75 + Math.min(5, layers) * 0.12;
    const bursts = Math.min(6, Math.max(2, shardCount + 1));

    for (let i = 0; i < bursts; i++) {
      const delay = i === 0 ? 0 : (0.008 + Math.random() * 0.034) * i;
      const t0 = now + delay;

      // 1) Rafale sèche haute fréquence (le "CRAC" cassant)
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 2900 + Math.random() * 3400 - layers * 160;
      hp.Q.value = 1.4 + Math.random() * 1.4;

      const gain = this.ctx.createGain();
      const dur = 0.016 + Math.random() * 0.022;
      const amp = (0.24 + Math.random() * 0.16) * thicknessBoost * (i === 0 ? 1.15 : 0.78);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(amp, t0 + 0.0022);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.masterGain);
      src.start(t0, Math.random() * 2.4, dur + 0.01);

      // 2) Corps croustillant médium-aigu (épaisseur de la coque)
      if (i < 2) {
        const bodySrc = this.ctx.createBufferSource();
        bodySrc.buffer = this.noiseBuffer;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1150 + Math.random() * 850;
        bp.Q.value = 2.0;

        const bGain = this.ctx.createGain();
        const bDur = 0.032 + layers * 0.006;
        bGain.gain.setValueAtTime(0.0001, t0);
        bGain.gain.linearRampToValueAtTime(0.14 * thicknessBoost, t0 + 0.003);
        bGain.gain.exponentialRampToValueAtTime(0.0001, t0 + bDur);

        bodySrc.connect(bp);
        bp.connect(bGain);
        bGain.connect(this.masterGain);
        bodySrc.start(t0, Math.random() * 2.2, bDur + 0.01);
      }
    }

    // 3) Petits tintements secs des écailles tombant sur la planche en bois
    const clinks = Math.min(3, Math.max(1, Math.floor(shardCount * 0.7)));
    for (let k = 0; k < clinks; k++) {
      const landTime = now + 0.18 + k * 0.075 + Math.random() * 0.09;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const f = 920 + Math.random() * 580;
      osc.frequency.setValueAtTime(f, landTime);
      osc.frequency.exponentialRampToValueAtTime(f * 0.42, landTime + 0.025);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, landTime);
      g.gain.linearRampToValueAtTime(0.032 * thicknessBoost, landTime + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, landTime + 0.03);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(landTime);
      osc.stop(landTime + 0.035);
    }
  }

  /**
   * Micro-tension craquante pendant la fraction de seconde où la cire givrée résiste.
   */
  triggerFrostStress() {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStressTime < 0.055) return;
    this.lastStressTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3400 + Math.random() * 1800;
    bp.Q.value = 4.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 2.2, 0.024);
  }

  /**
   * Son chaud et onctueux lors du trempage dans la cire fondue.
   */
  triggerWaxDip(layer = 1) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const base = 185 + layer * 24;
    osc.frequency.setValueAtTime(base * 0.72, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(base, now + 0.24);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  /**
   * Son cristallin rafraîchissant lors du givrage de la coque de cire.
   */
  triggerFrostChill() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const freqs = [1180, 1760];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.04, t + 0.24);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.32);
    });

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3800;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.04, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(now, Math.random() * 1.5, 0.28);
    }
  }

  /**
   * Son feutré basse fréquence pour la coupe du beurre ou le modelage crémeux.
   */
  updateButterSlice(speed, isKnife = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, Math.max(0, speed));

    const cutoff = isKnife ? 175 + s * 340 : 135 + s * 210;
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

    const freq = 150 + s * 230 + p * 85;
    const gain = Math.min(0.26, p * 0.13 + s * 0.17);
    this.waxFilter.frequency.setTargetAtTime(freq, now, 0.04);
    this.waxGain.gain.setTargetAtTime(gain, now, 0.035);

    const crackleInterval = 0.065 + (1 - Math.min(1, p + s)) * 0.11;
    if ((p > 0.15 || s > 0.2) && now - this.lastCrackleTime > crackleInterval) {
      if (Math.random() < 0.6) {
        this._triggerWaxCrackle(0.22 + p * 0.48);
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
