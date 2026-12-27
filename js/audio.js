// =========================================================
// DONG 2026 — Web Audio BGM / SFX + AI TTS Player
// =========================================================

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.bgmGain = null;
    this.bgmNodes = [];
    this.bgmEnabled = true;
    this.ttsEnabled = true;
    this.currentAudio = null;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.startAmbientBgm();
  }

  startAmbientBgm() {
    if (!this.ctx || this.bgmNodes.length > 0) return;

    const master = this.ctx.createGain();
    master.gain.value = this.bgmEnabled ? 0.11 : 0.0001;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.8;

    // Slow cinematic filter sweep
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    // Dark lush pad chord (A1, E2, A2, C3)
    const freqs = [55, 82.41, 110, 130.81];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (idx - 1.5) * 6;
      oscGain.gain.value = idx === 0 ? 0.34 : 0.16;
      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start();
      this.bgmNodes.push(osc);
    });

    filter.connect(master);
    master.connect(this.ctx.destination);
    this.bgmGain = master;
    this.bgmNodes.push(lfo);
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    if (this.bgmGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(this.bgmEnabled ? 0.11 : 0.0001, now, 0.25);
    }
    return this.bgmEnabled;
  }

  duckBgm(duck) {
    if (!this.bgmGain || !this.ctx || !this.bgmEnabled) return;
    const now = this.ctx.currentTime;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(duck ? 0.045 : 0.11, now, 0.2);
  }

  playTransition() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Sub-bass drop
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.45);
    subGain.gain.setValueAtTime(0.28, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.58);

    // Filtered air whoosh
    const bufferSize = this.ctx.sampleRate * 0.4;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(300, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.36);
    bp.Q.value = 1.4;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.09, now + 0.12);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(now);
  }

  playImpact() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Heavy punch
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.65);
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.75);

    // Crunch noise burst
    const len = this.ctx.sampleRate * 0.32;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.08));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.42, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.ctx.destination);
    src.start(now);
  }

  playBeepAlarm() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 960;
      g.gain.setValueAtTime(0.06, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.11);
    });
  }

  playPrestigeChord() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Warm golden major 9th chord (C4, E4, G4, B4, D5)
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(600, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.8);
      filter.frequency.exponentialRampToValueAtTime(900, now + 2.6);
      g.gain.setValueAtTime(0.001, now + i * 0.05);
      g.gain.linearRampToValueAtTime(0.065, now + i * 0.05 + 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + 2.9);
    });
  }

  playDanmakuPop() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 + Math.random() * 260, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.08);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  stopTts() {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.duckBgm(false);
  }

  playNarration(audioUrl, fallbackText) {
    this.stopTts();
    if (!this.ttsEnabled) return;

    const audio = new Audio(audioUrl);
    audio.preload = 'auto';
    audio.volume = 0.96;
    this.currentAudio = audio;

    audio.addEventListener('play', () => this.duckBgm(true));
    audio.addEventListener('ended', () => {
      if (this.currentAudio === audio) this.currentAudio = null;
      this.duckBgm(false);
    });
    audio.addEventListener('error', () => {
      if (this.currentAudio === audio) this.currentAudio = null;
      this.speakFallback(fallbackText);
    });

    audio.play().catch(() => {
      if (this.currentAudio === audio) this.currentAudio = null;
      this.speakFallback(fallbackText);
    });
  }

  speakFallback(text) {
    if (!text || !('speechSynthesis' in window) || !this.ttsEnabled) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-GB';
    utter.rate = 0.94;
    utter.pitch = 0.9;
    const voices = window.speechSynthesis.getVoices();
    const british = voices.find((v) => /en-GB/i.test(v.lang)) || voices.find((v) => /en-/i.test(v.lang));
    if (british) utter.voice = british;
    utter.onstart = () => this.duckBgm(true);
    utter.onend = () => this.duckBgm(false);
    window.speechSynthesis.speak(utter);
  }
}
