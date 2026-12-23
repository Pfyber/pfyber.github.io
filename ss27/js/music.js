// Generativna glasba za projektor (Web Audio, brez datotek in licenc): TV-kviz: ksilofon, hodeč bas, trobila, plosk.
// Tema se drži 16 taktov, potem pride nova. Med pisanjem ostane utrip z lesenim tiktakanjem, brez melodije in trobil.
// Uporaba: music.start() ob prvem kliku, music.toggle(), music.setMood(nivo 0–8), music.cue().

const PREF = 'ss27-music';
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
// Zanke štirih akordov (stopnje v duru). Ena zanka ostane 16 taktov, da ima glasba temo.
const LOOPS = [[0, 5, 1, 4], [0, 3, 1, 4], [0, 3, 0, 4], [3, 4, 2, 5], [0, 2, 3, 4], [1, 4, 0, 5]];
// Udarci trobil (16 korakov)
const STABS = [[3, 6], [6, 14], [2, 6, 11], [6, 7, 14], [3, 10]];
// Ritmi marimbe (16 korakov)
const PLUCKS = [[0, 3, 6, 8, 11, 14], [0, 2, 6, 8, 10, 14], [0, 3, 6, 10, 12], [2, 4, 7, 10, 12, 15], [0, 4, 6, 9, 12, 14]];
const BASSES = [[0, 6, 10], [0, 8, 11], [0, 3, 8], [0, 10, 14]];
// Občutek po nivojih. think = za pisanje: brez malega bobna in melodije, samo utrip, ki ne moti misli.
const THINK = { bpm: 112, lp: 5000, think: true, lead: 0, drums: 0.55 };
const MOODS = [
  { bpm: 118, lp: 7500, lead: 0.6, drums: 0.9 }, // lobby
  { bpm: 122, lp: 8000, lead: 0.5, drums: 1 }, // scene
  { bpm: 132, lp: 9000, lead: 0.5, drums: 1 }, // te jezi?
  THINK, // tvoj problem (pisanje)
  { bpm: 126, lp: 8500, lead: 0.6, drums: 1 }, // najslabša ideja
  { bpm: 120, lp: 8000, lead: 0.4, drums: 0.9 }, // vibe check
  { ...THINK, bpm: 116, drums: 0.7 }, // ekipe (brainstorming)
  { bpm: 128, lp: 8500, lead: 0.5, drums: 1 }, // shark tank
  { bpm: 136, lp: 10000, lead: 0.8, drums: 1 }, // razkritje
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

    // odmev v ritmu osminke s piko za marimbo in melodijo
    this.echo = ctx.createDelay(1.5); this.echo.delayTime.value = 45 / this.mood.bpm;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const elp = ctx.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 2200;
    const eg = ctx.createGain(); eg.gain.value = 0.3;
    this.echo.connect(elp).connect(fb).connect(this.echo); elp.connect(eg).connect(this.bus);

    // šum za bobne + vinilno prasketanje
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    this.vinyl();

    // tape "wow": počasno nihanje višine tipk
    this.wow = ctx.createOscillator(); this.wow.frequency.value = 0.35;
    this.wowAmt = ctx.createGain(); this.wowAmt.gain.value = 4;
    this.wow.connect(this.wowAmt); this.wow.start();

    // glasbeno stanje
    this.key = pick([0, 2, 3, 5, 7, 9]);
    this.voicing = null; this.bars = 0; this.loop = null; this.playing = null;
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
    const g = ctx.createGain(); g.gain.value = 0.004;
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
      const swing = this.step % 2 ? sd * 0.24 : 0;
      this.playStep(this.step % 16, this.t + swing, sd);
      this.t += sd;
      this.step++;
    }
  }

  newBar() {
    // nov nivo → nova tema od začetka
    if (this.playing !== this.mood) { this.playing = this.mood; this.bars = 0; }
    const n = this.bars++;
    const m = this.mood;
    this.bpm += Math.sign(m.bpm - this.bpm) * Math.min(4, Math.abs(m.bpm - this.bpm));
    this.echo.delayTime.setTargetAtTime(45 / this.bpm, this.t, 0.3);
    if (n % 16 === 0) this.newTheme(n);
    if (n % 8 === 0) this.newLayers(n);
    this.bar = n % 4;
    this.chord = this.buildChord(this.loop[this.bar]);
    this.fill = n % 8 === 7;
  }

  // tema: akordi, ritem in melodija, ki se ponavljajo 16 taktov
  newTheme(n) {
    if (n) this.key = (this.key + pick([1, 2, 5])) % 12; // dvig tonalitete kot v kvizu
    this.loop = pick(LOOPS.filter((l) => l !== this.loop));
    this.pluckSteps = pick(PLUCKS);
    let p = Math.floor(rnd() * 3);
    this.pluckTones = this.pluckSteps.map(() => { p = Math.max(0, Math.min(5, p + pick([1, 1, 2, -1, -2]))); return p; });
    this.bassSteps = pick(BASSES);
    this.stabs = pick(STABS);
    // vprašanje (takta 1–2) in odgovor (takta 3–4) z istim ritmom in drugačnim koncem
    const rhythm = pick([[4, 7, 10], [2, 4, 8, 11], [6, 8, 12], [0, 3, 6, 12]]);
    let q = 2 + Math.floor(rnd() * 3);
    const line = rhythm.map((st) => { q = Math.max(0, Math.min(6, q + pick([-1, 1, 1, 2, -2]))); return [st, q]; });
    this.lead = [line, [], line.map(([st, v], i) => [st, i === line.length - 1 ? pick([0, 2, 4]) : v]), []];
  }

  // vsakih 8 taktov se malo spremeni zasedba
  newLayers(n) {
    const first = n === 0;
    this.on2 = {
      bass: true,
      pad: this.mood.think,
      keys: !this.mood.think || rnd() < 0.4,
      lead: rnd() < this.mood.lead,
      stabs: !this.mood.think && (!first || rnd() < 0.6),
      high: !this.mood.think && rnd() < 0.6, // marimba oktavo višje
      sparse: this.mood.think && rnd() < 0.4,
    };
  }

  buildChord(deg) {
    const tones = [0, 2, 4, 6, 8].map((k) => MAJOR[(deg + k) % 7] + 12 * Math.floor((deg + k) / 7));
    // brez korena (bas ga igra), lega blizu prejšnje, da se akordi mehko prelivajo
    const center = this.voicing ? (this.voicing.reduce((a, b) => a + b, 0) / this.voicing.length) * 0.7 + 63 * 0.3 : 63;
    const notes = [...new Set(tones.slice(1, deg === 4 ? 4 : 5).map((iv) => {
      let m = 48 + this.key + iv;
      while (m < center - 6) m += 12;
      while (m > center + 6) m -= 12;
      return m;
    }))].sort((a, b) => a - b);
    this.voicing = notes;
    let root = 36 + this.key + tones[0];
    while (root > 46) root -= 12;
    // toni za marimbo in melodijo: samo akordni, zato nikoli ne zveni napačno
    const base = 60 + ((this.key + tones[0]) % 12);
    const tri = [0, tones[1] - tones[0], tones[2] - tones[0]];
    const scale = [...tri, 12, 12 + tri[1], 12 + tri[2], 24].map((x) => base + x);
    return { root, notes, scale };
  }

  playStep(s, t, sd) {
    if (s === 0) this.newBar();
    const m = this.mood, c = this.chord, L = this.on2, dr = m.drums;
    // bobni: kick na vsako dobo (v igri), plosk na 2 in 4, odprt činel na »in«
    if (m.think ? s === 0 || s === 8 : s % 4 === 0) this.kick(t, m.think ? 0.34 : s === 0 ? 0.62 : 0.5);
    if (s === 4 || s === 12) this.snap(t, (m.think ? 0.35 : 0.95) * dr);
    if (this.fill && !m.think && s >= 12) this.snap(t, 0.35 + (s - 12) * 0.12);
    if (m.think && s % 4 === 0) this.tock(t, s % 8 ? 800 : 1050, 0.11);
    if (!m.think || s % 2 === 0) this.shaker(t, (s % 4 === 2 ? 0.8 : s % 2 ? 0.22 : 0.35) * dr);
    // blazina drži akord cel takt
    if (s === 0 && L.pad) this.pad(t, c.notes, sd * 16);
    // tipke: kratki sinkopirani akordi
    if (L.keys && m.think && s === 6) c.notes.forEach((n) => this.key_(t, n, 0.05, sd * 2));
    if (L.stabs && this.stabs.includes(s)) this.stab(t, c.notes, sd * (this.fill ? 2.4 : 1.1));
    if (m.think) { if (this.bassSteps.includes(s)) this.bass(t, c.root + (s === this.bassSteps[2] ? 7 : 0), sd * 1.8, s ? 0.17 : 0.22); }
    else if (s % 4 === 0) {
      // hodeč bas: koren, terca, kvinta, poltonski pristop v naslednji akord
      let nx = 36 + this.key + MAJOR[this.loop[(this.bar + 1) % 4] % 7];
      while (nx > 46) nx -= 12;
      const walk = [c.root, c.root + c.scale[1] - c.scale[0], c.root + c.scale[2] - c.scale[0], nx + (nx > c.root ? -1 : 1)];
      this.bass(t, walk[s / 4], sd * 3, 0.25);
    } else if (s === 14) this.bass(t, c.root + 12, sd * 0.9, 0.16);
    // marimba nosi temo
    const k = this.pluckSteps.indexOf(s);
    if (k >= 0 && !(L.sparse && k % 2)) this.marimba(t, c.scale[this.pluckTones[k]] + (L.high ? 12 : 0), (k ? 0.21 : 0.26) * (0.85 + rnd() * 0.3), k % 2 ? 0.35 : -0.35);
    if (L.lead) for (const [st, v] of this.lead[this.bar]) if (st === s) this.bell(t, c.scale[v] + 12, 0.1, 0.7);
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

  // trobila: kratek, svetel sunek
  stab(t, notes, len) {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(4200, t + 0.03); lp.frequency.setTargetAtTime(1200, t + 0.04, 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.055, t + 0.012); g.gain.setTargetAtTime(0, t + len, 0.03);
    for (const n of notes) for (const det of [-8, 8]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(n); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + len + 0.25);
    }
    lp.connect(g); g.connect(this.bus); g.connect(this.verb);
  }

  // lesen »tik«
  tock(t, f, v) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.3, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.015);
    const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.07);
    o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.09);
  }

  // zadnjih 10 sekund: tik vsako sekundo, vse višje; ob nič gong
  countdown(left) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.02;
    if (left > 0) { this.tock(t, 900 + (10 - left) * 70, 0.4); if (left <= 3) this.tock(t + 0.25, 1600, 0.3); }
    else [0, 7, 12, 16].forEach((iv) => this.bell(t, 60 + this.key + iv, 0.16, 1.8));
  }

  // tlesk s prsti
  snap(t, v) {
    const ctx = this.ctx;
    for (const [d, a] of [[0, 0.6], [0.011, 1]]) {
      const n = ctx.createBufferSource(); n.buffer = this.noise;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2100; bp.Q.value = 1.6;
      const g = ctx.createGain(); g.gain.setValueAtTime(v * a, t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.09);
      n.connect(bp).connect(g); g.connect(this.bus); g.connect(this.verb);
      n.start(t + d, rnd() * 0.5, 0.12);
    }
  }

  shaker(t, v) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource(); n.buffer = this.noise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 6200; bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.3, t + 0.018); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.075);
    n.connect(bp).connect(g).connect(this.bus); n.start(t, rnd() * 0.5, 0.09);
  }

  marimba(t, m, v, pan) {
    const ctx = this.ctx, f = mtof(m);
    const out = ctx.createGain(); out.gain.value = 1;
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) p.pan.value = pan;
    for (const [mul, a, d] of [[1, 1, 0.16], [3.93, 0.22, 0.035], [9.2, 0.05, 0.012]]) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mul;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.003); g.gain.setTargetAtTime(0, t + 0.004, d);
      o.connect(g).connect(out); o.start(t); o.stop(t + d * 7 + 0.05);
    }
    out.connect(p).connect(this.bus); out.connect(this.echo); out.connect(this.verb);
  }

  pad(t, notes, len) {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4;
    lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1100, t + len * 0.5); lp.frequency.linearRampToValueAtTime(600, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.034, t + 0.45); g.gain.setValueAtTime(0.034, t + len); g.gain.linearRampToValueAtTime(0, t + len + 0.7);
    for (const n of notes) for (const det of [-6, 6]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(n); o.detune.value = det;
      this.wowAmt.connect(o.detune); o.connect(lp); o.start(t); o.stop(t + len + 0.8);
    }
    lp.connect(g); g.connect(this.bus); g.connect(this.verb);
  }

}

export const music = new Music();
