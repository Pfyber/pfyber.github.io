// Generativna lo-fi glasba za projektor. Vse se sintetizira sproti (Web Audio),
// zato se nikoli ne ponovi in ne rabi nobenih datotek ali licenc.
// Uporaba: music.start() ob prvem kliku, music.toggle(), music.setMood(nivo 0–8), music.cue().

const PREF = 'ss27-music';
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const PENTA = [0, 2, 4, 7, 9];
// Markov: stopnja akorda → možne naslednje (I ii iii IV V vi)
const NEXT = { 0: [3, 5, 1, 2, 3], 1: [4, 4, 3], 2: [5, 3], 3: [4, 1, 0, 2, 4], 4: [0, 5, 2, 0], 5: [1, 3, 4, 1] };
// razpoloženje po nivojih: tempo, svetlost filtra, gostota melodije, gostota bobnov
const MOODS = [
  { bpm: 80, lp: 1900, mel: 0.35, drums: 0.8 }, // lobby
  { bpm: 82, lp: 2100, mel: 0.4, drums: 0.9 }, // scene
  { bpm: 76, lp: 1500, mel: 0.2, drums: 0.7 }, // lov na probleme (pisanje)
  { bpm: 88, lp: 2600, mel: 0.5, drums: 1 }, // najslabša ideja
  { bpm: 92, lp: 2800, mel: 0.55, drums: 1 }, // bandit
  { bpm: 86, lp: 2400, mel: 0.45, drums: 1 }, // shark tank
  { bpm: 80, lp: 1800, mel: 0.3, drums: 0.8 }, // vibe check
  { bpm: 74, lp: 1300, mel: 0.25, drums: 0.6 }, // ekipe
  { bpm: 86, lp: 3000, mel: 0.6, drums: 1 }, // razkritje
];

const rnd = Math.random;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

class Music {
  constructor() {
    this.ctx = null;
    this.on = localStorage.getItem(PREF) !== 'off';
    this.mood = MOODS[0];
    this.listeners = new Set();
  }

  onChange(fn) { this.listeners.add(fn); }
  emit() { this.listeners.forEach((fn) => fn(this.on)); }

  // ---------------------------------------------------------------- zagon
  start() {
    if (!this.on) return;
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); this.fade(0.4); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();

    this.master = ctx.createGain(); this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = this.mood.lp; this.lp.Q.value = 0.5;
    this.bus = ctx.createGain();
    this.bus.connect(this.lp).connect(this.master).connect(comp).connect(ctx.destination);

    // prostor (umetni odmev)
    this.verb = ctx.createConvolver(); this.verb.buffer = this.impulse(2.4);
    const vg = ctx.createGain(); vg.gain.value = 0.32;
    this.verb.connect(vg).connect(this.bus);

    // šum za bobne + vinilno prasketanje
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    this.vinyl();

    // tape "wow": počasno nihanje višine tipk
    this.wow = ctx.createOscillator(); this.wow.frequency.value = 0.35;
    this.wowAmt = ctx.createGain(); this.wowAmt.gain.value = 7;
    this.wow.connect(this.wowAmt); this.wow.start();

    // glasbeno stanje
    this.key = pick([0, 2, 3, 5, 7, 9]);
    this.deg = 0; this.voicing = null; this.bars = 0; this.motif = null;
    this.step = 0; this.bpm = this.mood.bpm;
    this.t = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 25);
    this.fade(0.4);
  }

  impulse(sec) {
    const ctx = this.ctx, n = Math.floor(sec * ctx.sampleRate);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, 3);
    }
    return b;
  }

  vinyl() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = 0.012;
    src.connect(bp).connect(g).connect(this.master); src.start();
  }

  fade(v) {
    if (!this.ctx) return;
    const g = this.master.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(v, now + 1.2);
  }

  toggle() {
    this.on = !this.on;
    localStorage.setItem(PREF, this.on ? 'on' : 'off');
    if (this.on) this.start();
    else if (this.ctx) { this.fade(0); setTimeout(() => { if (!this.on) this.ctx.suspend(); }, 1300); }
    this.emit();
  }

  setMood(level) {
    this.mood = MOODS[Math.max(0, Math.min(MOODS.length - 1, level))] || MOODS[0];
    if (this.ctx) this.lp.frequency.setTargetAtTime(this.mood.lp, this.ctx.currentTime, 1.5);
  }

  // kratek "ding" ob prehodu na nov korak
  cue(big = false) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.02;
    const root = 72 + this.key;
    const notes = big ? [0, 4, 7, 11, 14, 19] : [0, 7, 12];
    notes.forEach((iv, i) => this.bell(t + i * 0.07, root + iv, big ? 0.22 : 0.16, 1.2));
  }

  // ---------------------------------------------------------------- sekvencer
  schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    while (this.t < ctx.currentTime + 0.15) {
      const sd = 60 / this.bpm / 4;
      const swing = this.step % 2 ? sd * 0.17 : 0;
      this.playStep(this.step % 16, this.t + swing, sd);
      this.t += sd;
      this.step++;
    }
  }

  newBar() {
    this.bars++;
    // tempo počasi drsi proti razpoloženju
    this.bpm += Math.sign(this.mood.bpm - this.bpm) * Math.min(2, Math.abs(this.mood.bpm - this.bpm));
    // akord (včasih ostane dva takta)
    if (this.bars === 1 || rnd() < 0.8) this.deg = pick(NEXT[this.deg]);
    // modulacija vsakih ~24 taktov, na toniki
    if (this.bars % 24 === 0) { this.key = (this.key + pick([5, 7, 3, 10, 2])) % 12; this.deg = 0; }
    this.chord = this.buildChord(this.deg);
    // ritem bobnov in tipk za ta takt
    const dr = this.mood.drums;
    this.pat = {
      kick: [0, ...(rnd() < 0.75 * dr ? [10] : []), ...(rnd() < 0.3 * dr ? [7] : []), ...(rnd() < 0.15 ? [14] : [])],
      ghost: rnd() < 0.3 ? pick([9, 15, 11]) : -1,
      hat16: rnd() < 0.25 * dr,
      open: rnd() < 0.15 ? 14 : -1,
      keys: pick([[0], [0, 6], [0, 10], [0, 7, 12], [2, 8], [0, 3, 10]]),
      bass2: rnd() < 0.6 ? pick([8, 10, 11]) : -1,
      approach: rnd() < 0.35,
    };
    // melodija: nov motiv ali ponovitev starega (ponovitev = občutek kompozicije)
    if (rnd() < this.mood.mel) {
      if (!this.motif || rnd() < 0.55) {
        const steps = [0, 3, 6, 8, 10, 12, 14].filter(() => rnd() < 0.45).slice(0, 4);
        let p = Math.floor(rnd() * 5);
        this.motif = steps.map((s) => { p = Math.max(0, Math.min(9, p + pick([-1, 1, 1, 2, -2, 0]))); return [s, p]; });
      }
      this.melody = this.motif;
    } else this.melody = [];
  }

  buildChord(deg) {
    const tones = [0, 2, 4, 6, ...(rnd() < 0.5 ? [8] : [])].map((k) => {
      const i = deg + k;
      return MAJOR[i % 7] + 12 * Math.floor(i / 7);
    });
    const root = 36 + this.key + tones[0];
    // brez korena (bas ga igra), voice-leading okoli prejšnje lege
    const center = this.voicing ? this.voicing.reduce((a, b) => a + b, 0) / this.voicing.length : 64;
    const notes = tones.slice(1).map((iv) => {
      let m = 48 + this.key + tones[0] + iv;
      while (m < center - 6) m += 12;
      while (m > center + 6) m -= 12;
      return Math.max(53, Math.min(76, m));
    }).sort((a, b) => a - b);
    this.voicing = notes;
    return { root, notes };
  }

  playStep(s, t, sd) {
    if (s === 0) this.newBar();
    const p = this.pat, c = this.chord, dr = this.mood.drums;
    // bobni
    if (p.kick.includes(s)) this.kick(t, s === 0 ? 0.9 : 0.65);
    if (s === 4 || s === 12) this.snare(t, 0.55 * (0.8 + 0.2 * dr));
    if (s === p.ghost) this.snare(t, 0.15);
    if (s === p.open) this.hat(t, 0.5, true);
    else if (s % 2 === 0 || p.hat16) this.hat(t, (s % 4 === 0 ? 0.45 : s % 2 === 0 ? 0.3 : 0.18) * dr, false);
    // tipke
    if (p.keys.includes(s)) {
      const len = sd * (p.keys.length === 1 ? 14 : 5);
      c.notes.forEach((m, i) => this.key_(t + i * 0.012 + rnd() * 0.008, m, 0.11 + rnd() * 0.03, len));
    }
    // bas
    if (s === 0) this.bass(t, c.root, sd * 7);
    if (s === p.bass2) this.bass(t, c.root + pick([0, 7, 12]), sd * 3);
    if (s === 14 && p.approach) {
      const nextRoot = 36 + this.key + MAJOR[pick(NEXT[this.deg]) % 7];
      this.bass(t, nextRoot + pick([-1, 1]), sd * 1.6, 0.5);
    }
    // melodija
    for (const [ms, pi] of this.melody || []) {
      if (ms !== s) continue;
      const m = 72 + this.key + PENTA[pi % 5] + 12 * Math.floor(pi / 5);
      this.bell(t, m, 0.09 + rnd() * 0.04, 1.4);
    }
    // občasni klik plošče
    if (rnd() < 0.02) this.click(t);
  }

  // ---------------------------------------------------------------- inštrumenti
  env(g, t, peak, a, dec, sus, len, rel) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(peak * sus, t + a, dec);
    g.gain.setTargetAtTime(0, t + len, rel);
  }

  key_(t, m, v, len) {
    const ctx = this.ctx, f = mtof(m);
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400 + rnd() * 400;
    const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f; o2.detune.value = 6;
    const o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = f * 4; // "tine"
    const g3 = ctx.createGain(); g3.gain.setValueAtTime(v * 0.25, t); g3.gain.setTargetAtTime(0, t, 0.05);
    [o1, o2, o3].forEach((o) => this.wowAmt.connect(o.detune));
    o1.connect(lp); o2.connect(lp); o3.connect(g3).connect(lp);
    lp.connect(g); g.connect(this.bus); g.connect(this.verb);
    this.env(g, t, v, 0.012, 0.4, 0.55, len, 0.35);
    const end = t + len + 2;
    [o1, o2, o3].forEach((o) => { o.start(t); o.stop(end); });
  }

  bass(t, m, len, v = 0.32) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(m);
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = mtof(m);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    const g = ctx.createGain();
    o.connect(g); o2.connect(g2).connect(g); g.connect(this.bus);
    this.env(g, t, v, 0.02, 0.5, 0.7, len, 0.08);
    o.start(t); o2.start(t); o.stop(t + len + 0.6); o2.stop(t + len + 0.6);
  }

  bell(t, m, v, len) {
    const ctx = this.ctx, f = mtof(m);
    const car = ctx.createOscillator(); car.type = 'sine'; car.frequency.value = f;
    const mod = ctx.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * 2;
    const mg = ctx.createGain(); mg.gain.setValueAtTime(f * 0.8, t); mg.gain.setTargetAtTime(0, t, 0.25);
    mod.connect(mg).connect(car.frequency);
    const g = ctx.createGain();
    car.connect(g); g.connect(this.bus); g.connect(this.verb);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.setTargetAtTime(0, t + 0.01, len / 4);
    car.start(t); mod.start(t); car.stop(t + len + 0.5); mod.stop(t + len + 0.5);
  }

  kick(t, v) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.45);
  }

  snare(t, v) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource(); n.buffer = this.noise; n.playbackRate.value = 0.8 + rnd() * 0.2;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    n.connect(bp).connect(g); g.connect(this.bus); g.connect(this.verb);
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 190;
    const og = ctx.createGain(); og.gain.setValueAtTime(v * 0.3, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(og).connect(this.bus);
    n.start(t, rnd() * 0.5, 0.25); o.start(t); o.stop(t + 0.1);
  }

  hat(t, v, open) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource(); n.buffer = this.noise;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
    const g = ctx.createGain(); const d = open ? 0.28 : 0.035 + rnd() * 0.02;
    g.gain.setValueAtTime(v * 0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    n.connect(hp).connect(g).connect(this.bus);
    n.start(t, rnd() * 0.5, d + 0.02);
  }

  click(t) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource(); n.buffer = this.noise;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.05 + rnd() * 0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.01);
    n.connect(g).connect(this.master); n.start(t, rnd() * 0.9, 0.015);
  }
}

export const music = new Music();
