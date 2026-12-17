// Projektor (oder) + upravljanje igre
import { createApi } from './api.js?v=10';
import { matchGroups, shortlistFor } from './match.js?v=10';
import {
  SCENES, sceneById, PROMPTS, TWISTS, QUESTIONS, CARDS, LEVELS, LEVEL_NAME, DURATION, AMBITION_LABEL,
  BAR_COLORS, TITLE_YEAR, TAGLINE, INVEST_TOTAL, LEVEL_COLORS, LEVEL_INK, season, newRoomCode, esc, short, fmtTime, levelIndex,
} from './content.js?v=10';
import { music } from './music.js?v=10';

const stage = document.getElementById('stage');
const tools = document.getElementById('tools');
const H = { api: null, code: null, room: null, d: {}, quizStats: false, seen: new Set(), lastHtml: '', busy: false, forgeUntil: 0, spinUntil: 0 };

// ------------------------------------------------------------ skaliranje
function fit() { stage.style.transform = `scale(${Math.min(innerWidth / 1280, innerHeight / 720)})`; }
addEventListener('resize', fit);
fit();

// ------------------------------------------------------------ zagon
async function boot() {
  try { H.api = await createApi(); } catch (e) {
    stage.innerHTML = `<h1>Napaka pri povezavi</h1><p class="orange mono">${esc(e.message)}</p>`;
    return;
  }
  const want = (new URLSearchParams(location.search).get('room') || localStorage.getItem('ss27-host-room') || '').toUpperCase();
  let room = want ? await H.api.getRoom(want).catch(() => null) : null;
  if (!room || room.host_id !== H.api.uid) room = await newRoom();
  H.code = room.code;
  H.room = room;
  localStorage.setItem('ss27-host-room', H.code);
  history.replaceState(null, '', '?room=' + H.code + (location.search.includes('demo') ? '&demo' : ''));
  drawTools();
  music.setMood(levelIndex(H.room.phase));
  H.api.watchRoom(H.code, (r) => {
    if (!r) return;
    const changed = r.phase !== H.room?.phase || r.step !== H.room?.step;
    H.room = r;
    if (changed) { H.lastHtml = ''; H.seen = new Set(); music.setMood(levelIndex(r.phase)); music.cue(r.phase === 'reveal' && r.step > 0); }
    refresh();
  });
  setInterval(refresh, 2000);
  setInterval(tick, 250);
  if (H.api.mode === 'demo') setInterval(() => { if (H.d.bots) H.api.botTick(H.code); }, 1200);
}

async function newRoom() {
  for (let i = 0; i < 6; i++) {
    try { return await H.api.createRoom(newRoomCode()); } catch (e) { /* zasedeno */ }
  }
  throw new Error('Sobe ni bilo mogoče ustvariti.');
}

function drawTools() {
  tools.innerHTML = `<button data-a="music" id="mus" title="Glasba (tipka M)"></button><button data-a="menu" title="Orodja">···</button><span id="tl" style="display:none;gap:6px">
    <button data-a="next">NAPREJ (PRESLEDNICA)</button><button data-a="plus">+60 S</button><button data-a="new">NOVA SOBA</button>
    ${H.api.mode === 'demo' ? '<button data-a="bots">+6 BOTOV</button><button data-a="reset">PONASTAVI DEMO</button>' : ''}</span>`;
  drawMus();
  tools.onclick = async (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'music') music.toggle();
    if (a === 'menu') { const tl = document.getElementById('tl'); tl.style.display = tl.style.display === 'none' ? 'flex' : 'none'; }
    if (a === 'next') next();
    if (a === 'plus' && H.room.ends_at) await H.api.setRoom(H.code, { ends_at: new Date(Math.max(Date.now(), new Date(H.room.ends_at)) + 60000).toISOString() });
    if (a === 'new' && confirmish()) { localStorage.removeItem('ss27-host-room'); location.href = location.pathname + (location.search.includes('demo') ? '?demo' : ''); }
    if (a === 'bots') { await H.api.addBots(H.code, 6); H.d.bots = true; refresh(); }
    if (a === 'reset') { await H.api.resetDemo(); localStorage.removeItem('ss27-host-room'); location.reload(); }
  };
}
function drawMus() { const b = document.getElementById('mus'); if (b) { b.textContent = music.on ? '♪ GLASBA' : '♪ TIHO'; b.classList.toggle('off', !music.on); } }
music.onChange(drawMus);
// brskalnik dovoli zvok šele po prvem kliku ali tipki
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => music.start(), { once: true }));
let pending = 0;
function confirmish() { if (Date.now() - pending < 3000) return true; pending = Date.now(); toast('Klikni še enkrat za potrditev.'); return false; }
function toast(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  t.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);background:#FF6A3D;color:#0B0C0E;padding:8px 14px;font-family:var(--mono);font-size:13px;z-index:9';
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}
addEventListener('keydown', (e) => {
  if (e.target.matches('input,textarea')) return;
  if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); next(); }
  if (e.code === 'KeyM') music.toggle();
});
stage.addEventListener('click', (e) => { if (e.target.closest('[data-next]')) next(); if (e.target.closest('[data-csv]')) csv(); });

// ------------------------------------------------------------ prehodi
const endsIn = (sec) => new Date(Date.now() + sec * 1000).toISOString();
const pickRand = (a) => a[Math.floor(Math.random() * a.length)];

async function next() {
  if (H.busy || !H.room) return;
  H.busy = true;
  try {
    const r = H.room, c = H.code, a = H.api;
    const set = (p) => a.setRoom(c, p);
    switch (r.phase) {
      case 'lobby': await set({ phase: 'scenes', step: 0, ends_at: endsIn(DURATION.scenes) }); break;
      case 'scenes': await set({ phase: 'pains', step: 0, ends_at: endsIn(DURATION.pains) }); break;
      case 'pains': {
        const hot = (await hotProblems()).slice(0, 5).map((p) => ({ id: p.id, body: p.body }));
        await set({ phase: 'worst', step: 0, ends_at: endsIn(DURATION.worst_write), data: { ...r.data, hot } });
        break;
      }
      case 'worst':
        if (r.step === 0) await set({ step: 1, ends_at: endsIn(DURATION.worst_vote) });
        else if (r.step === 1) await set({ step: 2, ends_at: null });
        else if (r.step === 2) await set({ step: 3, ends_at: endsIn(DURATION.worst_flip) });
        else await set({ phase: 'slot', step: 0, ends_at: null });
        break;
      case 'slot':
        if (r.step < 4) await spin(r.step + 1);
        else await set({ phase: 'shark', step: 0, ends_at: endsIn(DURATION.shark) });
        break;
      case 'shark': H.quizStats = false; await set({ phase: 'vibe', step: 0, ends_at: endsIn(DURATION.vibe) }); break;
      case 'vibe':
        if (!H.quizStats) { H.quizStats = true; H.lastHtml = ''; await set({ ends_at: new Date().toISOString() }); break; }
        H.quizStats = false;
        if (r.step + 1 < QUESTIONS.length) await set({ step: r.step + 1, ends_at: endsIn(DURATION.vibe) });
        else await runMatch();
        break;
      case 'match': await set({ phase: 'g_seed', step: 0, ends_at: endsIn(DURATION.g_seed) }); break;
      case 'g_seed': await pickWinners('idea', (g, v) => ({ seed: v })); await set({ phase: 'g_canvas', step: 0, ends_at: endsIn(DURATION.g_canvas) }); break;
      case 'g_canvas':
        if (r.step < CARDS.length - 1) await set({ step: r.step + 1, ends_at: endsIn(DURATION.g_canvas) });
        else { await pickCanvas(); await set({ phase: 'g_name', step: 0, ends_at: endsIn(DURATION.g_name) }); }
        break;
      case 'g_name': await pickWinners('name', (g, v) => ({ name: v || 'EKIPA ' + g.no })); await set({ phase: 'reveal', step: 0, ends_at: null }); break;
      case 'reveal': {
        const n = (await a.groups(c)).length;
        if (r.step < n) await set({ step: r.step + 1 });
        else await set({ phase: 'done', step: n });
        break;
      }
      default: break;
    }
  } catch (e) {
    toast('Napaka: ' + e.message);
  } finally {
    H.busy = false;
  }
}

async function hotProblems() {
  const [probs, pv] = await Promise.all([H.api.problems(H.code), H.api.problemVotes(H.code)]);
  const cnt = (id) => pv.filter((v) => v.problem_id === id).length;
  return probs.map((p) => ({ ...p, v: cnt(p.id) })).sort((a, b) => b.v - a.v || a.created_at.localeCompare(b.created_at));
}

async function spin(k) {
  const [hot, players] = await Promise.all([hotProblems(), H.api.players(H.code)]);
  const used = new Set(Object.values(H.room.data?.used || {}).flat());
  const pool = hot.slice(0, 8).filter((p) => !used.has(p.id));
  const prob = pickRand(pool.length ? pool : hot.slice(0, 8)) || { id: null, body: 'Karkoli, kar te jezi' };
  const sceneCounts = {};
  players.forEach((p) => (p.scenes || []).forEach((s) => { sceneCounts[s] = (sceneCounts[s] || 0) + 1; }));
  const weighted = Object.entries(sceneCounts).flatMap(([s, n]) => Array(n).fill(s));
  const scene = pickRand(weighted.length ? weighted : SCENES.map((s) => s.id));
  const usedT = new Set(H.room.data?.twists || []);
  const twist = pickRand(TWISTS.filter((t) => !usedT.has(t))) || pickRand(TWISTS);
  const slot = { problemId: prob.id, problem: short(prob.body, 120), scene, sceneLabel: sceneById[scene]?.label || scene, twist };
  H.spinUntil = Date.now() + 2600;
  const data = { ...H.room.data, slot, twists: [...usedT, twist], used: { ...(H.room.data?.used || {}), [k]: [prob.id] } };
  await H.api.setRoom(H.code, { phase: 'slot', step: k, ends_at: endsIn(DURATION.slot + 3), data });
}

async function runMatch() {
  H.forgeUntil = Date.now() + 4500;
  await H.api.setRoom(H.code, { phase: 'match', step: 0, ends_at: null });
  const [players, problems, pv, ideas] = await Promise.all([H.api.players(H.code), H.api.problems(H.code), H.api.problemVotes(H.code), H.api.ideas(H.code)]);
  const likes = { problems: new Map(), ideas: new Map() };
  const addP = (k, v) => { if (!likes.problems.has(k)) likes.problems.set(k, new Set()); likes.problems.get(k).add(v); };
  const addI = (k, id, amt) => { if (!likes.ideas.has(k)) likes.ideas.set(k, new Map()); const m = likes.ideas.get(k); m.set(id, (m.get(id) || 0) + amt); };
  problems.forEach((p) => addP(p.author, p.id));
  pv.forEach((v) => addP(v.voter, v.problem_id));
  ideas.forEach((i) => { if (i.kind !== 'worst') addI(i.author, i.id, 300); });
  players.forEach((p) => Object.entries(p.invest || {}).forEach(([id, amt]) => addI(p.id, id, amt)));
  const groups = matchGroups(players, likes, { problems: new Map(problems.map((p) => [p.id, p])), ideas: new Map(ideas.map((i) => [i.id, i])) });
  await H.api.writeGroups(H.code, groups);
  // kratek seznam semen za vsako skupino
  for (const g of groups) {
    for (const i of shortlistFor(g.members, players, ideas, 4)) await H.api.addItem(H.code, g.no, 'idea', i.body.slice(0, 160));
  }
  await H.api.setRoom(H.code, { step: 1 });
}

async function winnersBy(kind) {
  const [groups, items, votes] = await Promise.all([H.api.groups(H.code), H.api.items(H.code), H.api.itemVotes(H.code)]);
  return groups.map((g) => {
    const list = items.filter((i) => i.group_no === g.no && i.kind === kind)
      .map((i) => ({ ...i, v: votes.filter((x) => x.item_id === i.id).length, r: Math.random() }))
      .sort((a, b) => b.v - a.v || b.r - a.r);
    return { g, top: list[0]?.body || null };
  });
}
async function pickWinners(kind, patch) {
  const used = new Set();
  for (const { g, top } of await winnersBy(kind)) {
    let v = top;
    if (kind === 'name' && v) { const base = v; let k = 2; while (used.has(v)) v = `${base} ${k++}`; used.add(v); }
    await H.api.updateGroup(H.code, g.no, patch(g, v));
  }
}
async function pickCanvas() {
  const per = {};
  for (const c of CARDS) for (const { g, top } of await winnersBy(c.id)) { per[g.no] = per[g.no] || {}; if (top) per[g.no][c.id] = top; }
  for (const [no, canvas] of Object.entries(per)) await H.api.updateGroup(H.code, +no, { canvas });
}

// ------------------------------------------------------------ podatki
const NEED = {
  lobby: ['players'], scenes: ['players'], pains: ['players', 'problems', 'pv'],
  worst: ['players', 'ideas', 'iv'], slot: ['players', 'ideas'], shark: ['players', 'ideas'], vibe: ['players'],
  match: ['groups', 'players'], g_seed: ['groups', 'items', 'votes'], g_canvas: ['groups', 'items', 'votes'], g_name: ['groups', 'items', 'votes'],
  reveal: ['groups', 'items', 'votes'], done: ['groups'],
};
async function refresh() {
  if (!H.room) return;
  const a = H.api, c = H.code;
  try {
    const need = NEED[H.room.phase] || [];
    const f = { players: a.players, problems: a.problems, pv: a.problemVotes, ideas: a.ideas, iv: a.ideaVotes, groups: a.groups, items: a.items, votes: a.itemVotes };
    const res = await Promise.all(need.map((k) => f[k].call(a, c)));
    need.forEach((k, i) => { H.d[k] = res[i]; });
    if (H.d.players) H.d.bots = H.d.players.some((x) => x.bot);
  } catch (e) { /* omrežje */ }
  render();
}

// ------------------------------------------------------------ izris
function head(sub = '') {
  const n = levelIndex(H.room.phase);
  document.body.style.setProperty('--acc', LEVEL_COLORS[n]);
  document.body.style.setProperty('--acc-ink', LEVEL_INK[n]);
  const label = H.room.phase === 'lobby' ? `SEZONA ${season()}${H.api.mode === 'demo' ? ' · DEMO' : ''}` : `${String(n).padStart(2, '0')} · ${LEVEL_NAME[H.room.phase] || ''}${sub ? ' · ' + sub : ''}`;
  return `${n ? `<div class="bgnum">${String(n).padStart(2, '0')}</div>` : ''}<header><div class="wm">STARTUP SIMULATOR <span class="acc">${TITLE_YEAR}</span></div>
    <div class="row" style="gap:14px"><div class="lvl">${label}</div><div class="phasebar">${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<div style="width:22px;background:${i <= n ? LEVEL_COLORS[i] : 'var(--line)'}"></div>`).join('')}</div></div></header>`;
}
const foot = (text, btn) => `<footer><div class="label">${text}</div>${btn ? `<button class="btn" data-next>${btn}</button>` : ''}</footer>`;
const stat = (label, val, o = false, id = '') => `<div class="stat ${o ? 'o' : ''}"><span class="label" style="font-size:11px;${o ? 'color:var(--orange)' : ''}">${label}</span><b ${id ? `id="${id}"` : ''}>${val}</b></div>`;
const timerStat = () => stat('ČAS', '', true, 'ht');
const bigTimer = (label = 'ČAS') => `<div class="timerpill"><div class="label">${label}</div><div id="ht"></div></div>`;
const nPlayers = () => (H.d.players || []).length;

function render() {
  const views = { lobby: vLobby, scenes: vScenes, pains: vPains, worst: vWorst, slot: vSlot, shark: vShark, vibe: vVibe, match: vMatch, g_seed: vGroups, g_canvas: vGroups, g_name: vGroups, reveal: vReveal, done: vDone };
  const out = (views[H.room.phase] || vLobby)();
  if (out !== H.lastHtml) {
    H.lastHtml = out;
    stage.innerHTML = out;
    if (H.room.phase === 'lobby') drawQR();
    tick();
  }
}
function tick() {
  const el = document.getElementById('ht');
  const r = H.room;
  if (!r) return;
  const left = r.ends_at ? (new Date(r.ends_at) - Date.now()) / 1000 : null;
  if (el) el.textContent = left == null ? '–' : fmtTime(left);
  if (r.phase === 'vibe' && !H.quizStats && left != null && left <= 0) { H.quizStats = true; render(); }
  if (r.phase === 'match' && H.forgeUntil && Date.now() > H.forgeUntil) { H.forgeUntil = 0; render(); }
  if (r.phase === 'slot' && H.spinUntil && Date.now() > H.spinUntil) { H.spinUntil = 0; H.landAt = Date.now(); H.lastHtml = ''; render(); }
}

function joinUrl() {
  const base = location.href.split('?')[0].replace(/host(\.html)?$/, '');
  return base + '?r=' + H.code + (H.api.mode === 'demo' && location.search.includes('demo') ? '&demo' : '');
}
function drawQR() {
  const el = document.getElementById('qr');
  if (!el || !window.qrcode) return;
  const q = window.qrcode(0, 'M');
  q.addData(joinUrl());
  q.make();
  el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

function cards(list, fn) {
  return list.map((x, i) => { const fresh = !H.seen.has(x.id); H.seen.add(x.id); return fn(x, i, fresh); }).join('');
}

// ---------- lobby
function vLobby() {
  const shown = joinUrl().replace(/^https?:\/\//, '').split('?')[0].replace(/\/$/, '');
  return `${head()}
  <section style="display:flex;gap:40px;align-items:stretch">
    <div class="grow" style="display:flex;flex-direction:column;gap:10px;justify-content:center">
      <div style="font-size:22px;line-height:1.3;max-width:640px">${esc(TAGLINE)}</div>
      <div class="label" style="margin-top:6px">PRIDRUŽI SE NA</div>
      <div class="cond" style="font-weight:700;font-size:${shown.length > 28 ? 40 : 48}px;line-height:1">${esc(shown)}</div>
      <div class="row" style="gap:10px;margin-top:4px">
        ${H.code.split('').map((ch) => `<div class="letter" style="width:68px;height:80px;font-size:58px">${ch}</div>`).join('')}
        <div style="margin-left:18px;display:flex;flex-direction:column;gap:6px"><div class="label">V SOBI</div><div class="cond acc" style="font-weight:800;font-size:56px;line-height:1">${nPlayers()}</div></div>
      </div>
    </div>
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px"><div class="qr" id="qr" style="width:200px;height:200px"></div><div class="label">SKENIRAJ</div></div>
  </section>
  <section style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;border-top:1px solid var(--line);padding-top:14px">
    ${LEVELS.map((l) => `<div class="box" style="padding:10px 12px;display:flex;flex-direction:column;gap:4px"><div class="label acc">${l.n}</div><div class="cond" style="font-weight:700;font-size:20px;line-height:1">${l.t}</div><div class="muted" style="font-size:13px;line-height:1.3">${l.d}</div></div>`).join('')}
  </section>
  ${foot('VSE JE ANONIMNO. EKIPO IZVEŠ ŠELE NA KONCU.', 'ZAČNI')}`;
}

// ---------- 1 scene
function vScenes() {
  const players = H.d.players || [];
  const done = players.filter((p) => (p.scenes || []).length >= 3).length;
  const cnt = Object.fromEntries(SCENES.map((s) => [s.id, 0]));
  players.forEach((p) => (p.scenes || []).forEach((s) => { if (s in cnt) cnt[s]++; }));
  const max = Math.max(1, ...Object.values(cnt));
  const top = SCENES.slice().sort((a, b) => cnt[b.id] - cnt[a.id])[0];
  return `${head()}
  <section class="between" style="align-items:flex-end;gap:32px"><div style="display:flex;flex-direction:column;gap:8px"><h1>Kaj zanima ta razred?</h1><div class="muted" style="font-size:20px">Vsak izbere vsaj tri. Napačnih odgovorov ni, so samo redki.</div></div>
    <div class="row" style="gap:10px;flex-shrink:0">${stat('IZBRALO', `${done}/${players.length}`)}${timerStat()}</div></section>
  <section style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px">
    ${SCENES.map((s) => {
      const n = cnt[s.id], hot = n === max && n > 0;
      return `<div class="box" style="padding:8px 10px;display:flex;flex-direction:column;gap:6px;${hot ? '--hot:1;background:var(--bg);color:var(--paper)' : ''}">
        <div class="between" style="align-items:center"><div style="font-size:15px;font-weight:500;line-height:1.15">${esc(s.label)}</div><div class="cond" style="font-weight:800;font-size:24px;line-height:1;${hot ? 'color:var(--acc)' : n ? '' : 'color:var(--line)'}">${n}</div></div>
        <div class="thin" style="height:4px"><div style="width:${Math.round(n / max * 100)}%;${hot ? '' : 'background:var(--text)'}"></div></div></div>`;
    }).join('')}
  </section>
  ${foot(done && cnt[top.id] ? `NAJBOLJ PRILJUBLJENO: ${esc(top.label.toUpperCase())}` : 'IZBIRAJ NA TELEFONU.', 'NA LOV')}`;
}

// ---------- 2 lov na bolečino
function vPains() {
  const probs = H.d.problems || [], pv = H.d.pv || [];
  const cnt = (id) => pv.filter((v) => v.problem_id === id).length;
  const ranked = probs.map((p) => ({ ...p, v: cnt(p.id) })).sort((a, b) => b.v - a.v || b.created_at.localeCompare(a.created_at)).slice(0, 8);
  return `${head()}
  <section class="between" style="align-items:flex-start;gap:24px">
    <div style="display:flex;flex-direction:column;gap:10px"><h1 style="font-size:52px">Kaj ti manjka? Kaj te jezi?</h1>
      <div class="think-strip">${PROMPTS.map((p, i) => `<div class="think-pill"><b>${i + 1}</b>${esc(p.q)}</div>`).join('')}</div></div>
    <div class="row" style="gap:10px;flex-shrink:0;align-items:stretch">${stat('NA ZIDU', probs.length)}${stat('»TUDI MENE«', pv.length)}${timerStat()}</div>
  </section>
  ${ranked.length ? `<section class="grid4">${cards(ranked, (p, i, fresh) => {
    const hot = i < 3 && p.v > 0;
    return `<div class="pcard ${hot ? 'hot' : ''}" style="${fresh ? '' : 'animation:none'}"><div style="font-size:17px;line-height:1.3;font-weight:500">${esc(short(p.body, 110))}</div><div class="votes">+${p.v}</div></div>`;
  })}</section>` : `<div class="center" style="font-size:26px">Zid je še prazen. Prvi problem je vedno najtežji.</div>`}
  ${foot(`${plSl(nPlayers(),'TELEFON','TELEFONA','TELEFONI','TELEFONOV')} · PIŠI PROBLEME. PRI TUJIH PRITISNI »TUDI MENE«.`, 'NAJSLABŠA IDEJA')}`;
}

// ---------- 3 najslabša ideja
function vWorst() {
  const s = H.room.step;
  const ideas = H.d.ideas || [], iv = H.d.iv || [];
  const worst = ideas.filter((i) => i.kind === 'worst');
  const flips = ideas.filter((i) => i.kind === 'flip');
  const hot = H.room.data?.hot || [];
  if (s === 0) {
    return `${head('PIŠI')}
    <section class="between" style="align-items:flex-start;gap:32px"><div style="display:flex;flex-direction:column;gap:10px"><div class="label orange">OBRNJENI BRAINSTORMING</div><h1 style="font-size:56px">Izmisli si najslabšo možno aplikacijo.</h1><div class="muted" style="font-size:22px">Vsak dobi enega od petih najbolj vročih problemov.</div></div>${bigTimer()}</section>
    <section style="display:flex;flex-direction:column;gap:8px">${hot.map((p, i) => `<div class="box" style="padding:10px 14px;display:flex;gap:14px;align-items:center"><div class="cond orange" style="font-weight:800;font-size:28px;width:24px">${i + 1}</div><div style="font-size:19px">${esc(short(p.body, 120))}</div></div>`).join('')}</section>
    ${foot(`${plSl(worst.length,'GROZOTA','GROZOTI','GROZOTE','GROZOT')} · BOLJ BUTASTO, BOLJE`, 'GLASOVANJE')}`;
  }
  if (s === 1) {
    return `${head('GLASUJ')}
    <section class="between" style="align-items:flex-start;gap:32px"><div style="display:flex;flex-direction:column;gap:10px"><div class="label orange">GLASOVANJE</div><h1 style="font-size:64px">Katera je najslabša?</h1><div class="muted" style="font-size:22px">${plSl(worst.length,'grozota','grozoti','grozote','grozot')}. Vsak ima 3 glasove.</div></div>${bigTimer()}</section>
    <section class="center"><div class="cond" style="font-weight:800;font-size:160px;line-height:1">${iv.length}</div><div class="label">ODDANIH GLASOV</div></section>
    ${foot('ZMAGOVALCI GREDO NA ODER.', 'RAZGLASI')}`;
  }
  if (s === 2) {
    const top = worst.map((w) => ({ ...w, v: iv.filter((x) => x.idea_id === w.id).length })).sort((a, b) => b.v - a.v).slice(0, 3);
    return `${head('ODER')}
    <section style="display:flex;flex-direction:column;gap:6px"><div class="label orange">NAJSLABŠE IDEJE RAZREDA</div><h1 style="font-size:52px">Čestitamo. To je katastrofa.</h1></section>
    <section style="display:grid;grid-template-columns:1fr 1.25fr 1fr;gap:16px;align-items:end">
      ${[1, 0, 2].map((k) => {
        const w = top[k];
        if (!w) return '<div></div>';
        const hgt = [320, 260, 220][k];
        return `<div class="pcard" style="min-height:${hgt}px;justify-content:space-between;animation-delay:${(2 - k) * 500}ms;animation-fill-mode:backwards;${k === 0 ? '--hot:1;background:var(--orange);color:var(--bg)' : ''}">
          <div class="between"><div class="cond" style="font-weight:800;font-size:56px;line-height:1;color:${k === 0 ? 'var(--orange)' : 'var(--muted)'}">#${k + 1}</div><div class="mono" style="font-weight:700;font-size:18px">+${w.v}</div></div>
          <div style="font-size:${k === 0 ? 24 : 19}px;line-height:1.3;font-weight:500">${esc(short(w.body, 150))}</div>
          <div class="label" style="font-size:11px">PROBLEM: ${esc(short(w.meta?.problem || '', 60)).toUpperCase()}</div></div>`;
      }).join('')}
    </section>
    ${foot('ZDAJ RESNO: V VSAKI GROZOTI JE DOBRA IDEJA.', 'OBRNI JIH')}`;
  }
  return `${head('OBRNI')}
  <section class="between" style="align-items:flex-start;gap:32px"><div style="display:flex;flex-direction:column;gap:10px"><div class="label acc">OBRNI GROZOTO</div><h1 style="font-size:52px">Dobiš tujo grozoto. Naredi iz nje nekaj uporabnega.</h1></div>${bigTimer()}</section>
  <section class="grid4" style="grid-template-columns:repeat(3,minmax(0,1fr))">${cards(flips.slice(-6).reverse(), (f, i, fresh) => `<div class="pcard" style="${fresh ? '' : 'animation:none'}"><div class="label" style="font-size:11px;text-decoration:line-through">${esc(short(f.meta?.worst || '', 60))}</div><div style="font-size:17px;line-height:1.3;font-weight:500">${esc(short(f.body, 120))}</div></div>`)}</section>
  ${foot(`OBRNJENO: ${flips.length}`, 'ENOROKI BANDIT')}`;
}

// ---------- 4 slot
function vSlot() {
  const s = H.room.data?.slot, k = H.room.step;
  if (!k || !s) {
    return `${head()}
    <div class="center" style="gap:18px"><div class="forge" style="font-size:112px">ENOROKI BANDIT</div><div style="font-size:28px">Problem + scena + twist. Štirje vrtljaji, 90 sekund za vsako idejo.</div><div class="muted" style="font-size:20px">Ne premišljuj. Prva ideja je dovolj dobra.</div></div>
    ${foot('PRITISNI ZA PRVI VRTLJAJ.', 'ZAVRTI')}`;
  }
  const spinning = H.spinUntil > Date.now();
  const roundIdeas = (H.d.ideas || []).filter((i) => i.kind === 'slot' && i.meta?.round === k);
  const reel = (label, val, cls, delay) => `<div class="reel"><div class="label">${label}</div><div class="reel-win"><div class="reel-val ${cls} ${spinning ? 'spin' : Date.now() - (H.landAt || 0) < 1500 ? 'land' : ''}" style="animation-delay:${delay}ms">${esc(val)}</div></div></div>`;
  return `${head(`VRTLJAJ ${k} / 4`)}
  <section class="between" style="align-items:flex-start;gap:24px"><h1 style="font-size:40px">Kakšna aplikacija je to?</h1>${bigTimer()}</section>
  <section style="display:grid;grid-template-columns:1.6fr 1fr 1fr;gap:12px">
    ${reel('PROBLEM', s.problem, '', 0)}${reel('SCENA', s.sceneLabel, 'lime', 400)}${reel('TWIST', s.twist, 'orange', 800)}
  </section>
  <section class="grid4" style="grid-template-columns:repeat(3,minmax(0,1fr))">${spinning ? '' : cards(roundIdeas.slice(-6).reverse(), (f, i, fresh) => `<div class="pcard" style="${fresh ? '' : 'animation:none'}"><div style="font-size:17px;line-height:1.3">${esc(short(f.body, 120))}</div></div>`)}</section>
  ${foot(`IDEJE V TEM VRTLJAJU: ${roundIdeas.length}`, k < 4 ? 'NASLEDNJI VRTLJAJ' : 'SHARK TANK')}`;
}

// ---------- 5 shark tank
function vShark() {
  const players = H.d.players || [], ideas = H.d.ideas || [];
  const money = {};
  let investors = 0, total = 0;
  players.forEach((p) => { const e = Object.entries(p.invest || {}); if (e.length) investors++; e.forEach(([id, v]) => { money[id] = (money[id] || 0) + v; total += v; }); });
  const ranked = ideas.filter((i) => i.kind !== 'worst' && money[i.id]).map((i) => ({ ...i, m: money[i.id] })).sort((a, b) => b.m - a.m).slice(0, 6);
  const max = Math.max(1, ...ranked.map((r) => r.m));
  const pool = ideas.filter((i) => i.kind !== 'worst').length;
  return `${head()}
  <section class="between" style="align-items:flex-end;gap:32px"><div style="display:flex;flex-direction:column;gap:8px"><h1 style="font-size:52px">Shark Tank</h1><div class="muted" style="font-size:20px">Vsak ima ${INVEST_TOTAL} € navideznega denarja. Vlagaj v ideje, ki bi jih sam uporabljal. Na trgu: ${plSl(pool,'ideja','ideji','ideje','idej')}.</div></div>
    <div class="row" style="gap:10px;flex-shrink:0">${stat('VLAGATELJI', `${investors}/${players.length}`)}${stat('VLOŽENO', total.toLocaleString('sl-SI') + ' €')}${timerStat()}</div></section>
  <section style="display:flex;flex-direction:column;gap:7px">
    ${ranked.length ? ranked.map((r, i) => `<div class="box" style="padding:8px 14px;display:flex;gap:14px;align-items:center;${i === 0 ? '--hot:1;background:var(--bg);color:var(--paper)' : ''}">
      <div class="cond" style="font-weight:800;font-size:26px;width:24px;color:${i === 0 ? 'var(--acc)' : 'var(--muted)'}">${i + 1}</div>
      <div class="grow" style="display:flex;flex-direction:column;gap:2px"><div style="font-size:17px;font-weight:500;line-height:1.25">${esc(short(r.body, 110))}</div><div class="label" style="font-size:10px">${r.kind === 'flip' ? 'IZ GROZOTE: <s>' + esc(short(r.meta?.worst || '', 60)) + '</s>' : r.kind === 'slot' ? 'BANDIT: ' + esc(r.meta?.sceneLabel || '') + ' · ' + esc(r.meta?.twist || '') : ''}</div></div>
      <div style="width:220px;display:flex;flex-direction:column;gap:4px;align-items:flex-end"><div class="mono acc" style="font-weight:700;font-size:16px">${r.m.toLocaleString('sl-SI')} €</div><div class="thin" style="width:100%"><div style="width:${Math.round(r.m / max * 100)}%"></div></div></div></div>`).join('')
      : '<div class="muted" style="font-size:24px">Trg je še tih. Prvi vlagatelj dobi največ slave.</div>'}
  </section>
  ${foot('KAMOR VLOŽIŠ, TJA TE POTEGNE PRI SESTAVLJANJU EKIP.', 'VIBE CHECK')}`;
}

// ---------- 6 vibe
function vVibe() {
  const q = QUESTIONS[H.room.step];
  const players = H.d.players || [];
  const answered = players.filter((p) => p.answers?.[q.id] != null);
  if (!H.quizStats && players.length && answered.length === players.length) H.quizStats = true;
  const sub = `${H.room.step + 1} / ${QUESTIONS.length}`;
  if (!H.quizStats) {
    return `${head(sub)}
    <section class="between" style="align-items:flex-start;gap:32px"><div style="display:flex;flex-direction:column;gap:10px"><div class="label orange">${esc(q.tag)}</div><h1 style="font-size:60px">${esc(q.q)}</h1></div>${bigTimer()}</section>
    <section class="grid4" style="grid-template-columns:repeat(${q.o.length},minmax(0,1fr))">${q.o.map((o, i) => `<div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><div class="mono" style="font-size:20px;font-weight:700;color:${BAR_COLORS[i]}">${'ABCD'[i]}</div><div style="font-size:24px;font-weight:500;line-height:1.25">${esc(o)}</div></div>`).join('')}</section>
    <section style="display:flex;flex-direction:column;gap:8px"><div class="between"><div class="label">ODGOVORI</div><div class="cond" style="font-weight:800;font-size:32px"><span class="acc">${answered.length}</span> / ${players.length}</div></div><div class="thin"><div style="width:${players.length ? Math.round(answered.length / players.length * 100) : 0}%"></div></div></section>
    ${foot('ODGOVORI NA TELEFONU. ANONIMNO.', 'POKAŽI')}`;
  }
  const counts = q.o.map((_, i) => answered.filter((p) => p.answers[q.id] === i).length);
  const total = answered.length || 1;
  const pct = counts.map((c) => Math.round((c / total) * 100));
  const topI = counts.indexOf(Math.max(...counts));
  const comment = answered.length ? q.c[topI].replace('{p}', pct[topI]) : 'Nihče ni odgovoril. Tudi to je odgovor.';
  const nq = QUESTIONS[H.room.step + 1];
  return `${head(sub)}
  <section style="display:flex;flex-direction:column;gap:8px"><div class="label orange">${esc(q.tag)}</div><h1 style="font-size:48px">${esc(q.q)}</h1></section>
  <section style="display:flex;gap:32px">
    <div class="grow" style="display:flex;flex-direction:column;gap:14px">${q.o.map((o, i) => `<div style="display:flex;flex-direction:column;gap:6px"><div class="between"><div style="font-size:20px;font-weight:500"><span class="mono muted" style="margin-right:10px">${'ABCD'[i]}</span>${esc(o)}</div><div class="cond" style="font-weight:800;font-size:32px;color:var(--bg)">${pct[i]} %</div></div><div class="bar"><div style="width:${pct[i]}%;background:${BAR_COLORS[i]}"></div></div></div>`).join('')}</div>
    <aside style="width:340px;display:flex;flex-direction:column;gap:14px">
      <div style="--hot:1;background:var(--bg);color:var(--paper);padding:18px;display:flex;flex-direction:column;gap:10px"><div class="label acc">MOJSTER</div><p style="margin:0;font-size:22px;line-height:1.3;font-weight:500">${esc(comment)}</p></div>
      ${stat('ODGOVORI', `${answered.length}/${players.length}`)}
    </aside>
  </section>
  ${foot(nq ? 'NASLEDNJE: ' + esc(nq.tag) : 'NASLEDNJE: KOVANJE EKIP', nq ? 'NAPREJ' : 'SKUJ EKIPE')}`;
}

// ---------- 7 kovanje + skupine
const seats = (g) => g.members.map(() => '<span style="width:10px;height:10px;background:var(--text);display:inline-block"></span>').join('');
function vMatch() {
  const groups = H.d.groups || [];
  if (H.forgeUntil > Date.now() || !groups.length) {
    return `${head()}<div class="center" style="gap:24px"><div class="forge spark">KUJEMO EKIPE</div>
    <div class="muted" style="font-size:24px">Scene, problemi, naložbe in vibe. Brez vlog.</div><div class="label pulse">NIHČE ŠE NE VE, KDO JE S KOM</div></div>`;
  }
  const s3 = groups.filter((g) => g.members.length === 3).length, s4 = groups.filter((g) => g.members.length === 4).length;
  return `${head()}
  <section style="display:flex;flex-direction:column;gap:10px"><div class="label acc">SKOVANO</div><h1 style="font-size:64px">${plSl(groups.length,'anonimna ekipa','anonimni ekipi','anonimne ekipe','anonimnih ekip')}.</h1>
    <div class="muted" style="font-size:22px">${plSl(nPlayers(),'človek','človeka','ljudje','ljudi')} · ${s3} × 3${s4 ? ` · ${s4} × 4` : ''}. Na telefonih vas čakajo ideje, v katere ste vložili.</div></section>
  <section class="grid4">${groups.map((g, i) => `<div class="pcard" style="animation-delay:${i * 90}ms;animation-fill-mode:backwards"><div class="between"><span class="label">EKIPA ?</span><span class="row" style="gap:3px">${seats(g)}</span></div><div class="cond" style="font-weight:800;font-size:44px;line-height:1">${g.info?.match ?? '–'} %</div><div class="label" style="font-size:11px">${esc((g.info?.chips || [])[0] || 'UJEMANJE')}</div></div>`).join('')}</section>
  ${foot('NASLEDNJE: STARTUP V 12 MINUTAH.', 'ZAČNI')}`;
}

function vGroups() {
  const ph = H.room.phase, st = H.room.step;
  const kind = ph === 'g_seed' ? 'idea' : ph === 'g_name' ? 'name' : CARDS[st]?.id;
  const groups = H.d.groups || [], items = H.d.items || [], votes = H.d.votes || [];
  const cnt = (no) => items.filter((i) => i.group_no === no && i.kind === kind).length;
  const vcnt = (no) => votes.filter((v) => v.group_no === no && items.some((i) => i.id === v.item_id && i.kind === kind)).length;
  const max = Math.max(1, ...groups.map((g) => cnt(g.no)));
  const steps = [['IDEJA', ph === 'g_seed'], ...CARDS.map((c, i) => [c.tag, ph === 'g_canvas' && st === i]), ['IME', ph === 'g_name']];
  const title = ph === 'g_seed' ? 'Ekipe izbirajo idejo.' : ph === 'g_name' ? 'Ekipe iščejo ime.' : CARDS[st].q;
  return `${head(ph === 'g_canvas' ? `KARTICA ${st + 1} / 4` : '')}
  <section class="between" style="align-items:flex-end;gap:32px">
    <div style="display:flex;flex-direction:column;gap:12px"><h1 style="font-size:${ph === 'g_canvas' ? 40 : 44}px">${esc(title)}</h1>
      <div class="row" style="flex-wrap:wrap">${steps.map(([t, on]) => `<div class="mono" style="padding:6px 10px;font-size:12px;${on ? 'background:var(--bg);color:var(--paper);font-weight:700' : 'background:var(--panel);color:var(--muted)'}">${t}</div>`).join('')}</div></div>
    ${bigTimer('DO KONCA')}
  </section>
  <section class="grid4" style="gap:12px">${groups.map((g) => {
    const n = cnt(g.no), lead = n === max && n > 0;
    return `<div class="box" style="padding:14px;display:flex;flex-direction:column;gap:8px;${lead ? '--hot:1;background:var(--bg);color:var(--paper)' : ''}">
      <div class="between" style="align-items:center"><span class="label">EKIPA ?</span><span class="row" style="gap:3px">${seats(g)}</span></div>
      <div class="row" style="align-items:baseline"><div class="cond" style="font-weight:800;font-size:52px;line-height:.9;${lead ? 'color:var(--acc)' : ''}">${n}</div><div class="label">${plSl(n,'PREDLOG','PREDLOGA','PREDLOGI','PREDLOGOV').replace(/^\d+ /,'')} · ${plSl(vcnt(g.no),'GLAS','GLASOVA','GLASOVI','GLASOV')}</div></div>
      <div class="thin"><div style="width:${Math.round(n / max * 100)}%;${lead ? '' : 'background:var(--text)'}"></div></div></div>`;
  }).join('')}</section>
  ${foot('VSE POTEKA ANONIMNO NA TELEFONIH.', ph === 'g_name' ? 'RAZKRITJE' : 'NAPREJ')}`;
}

// ---------- 8 razkritje
function vReveal() {
  const groups = H.d.groups || [];
  const k = H.room.step;
  if (k === 0) {
    return `${head()}<div class="center" style="gap:20px"><div class="forge">RAZKRITJE</div><div class="muted" style="font-size:28px">${plSl(groups.length,'ekipa','ekipi','ekipe','ekip')}. Ko se na telefonu prižge tvoja številka, poišči svoje.</div></div>
    ${foot('ŠTEVILKE GREDO PO VRSTI.', 'PRVA EKIPA')}`;
  }
  const g = groups.find((x) => x.no === k);
  if (!g) return vDone();
  const cv = g.canvas || {};
  return `${head(`${k} / ${groups.length}`)}
  <section style="display:flex;gap:28px;flex:1;min-height:0">
    <div style="width:270px;display:flex;flex-direction:column;gap:10px"><div class="bignum" style="width:270px;height:340px"><div class="between mono" style="font-weight:700;font-size:13px;letter-spacing:.08em"><span>EKIPA</span><span>${plSl(g.members.length,'ČLAN','ČLANA','ČLANI','ČLANOV')} · ${g.info?.match ?? '–'} %</span></div>
      <div class="cond" style="font-weight:800;font-size:${g.no > 9 ? 200 : 280}px;line-height:.8;text-align:center">${g.no}</div></div>
      <div class="label" style="line-height:1.5">NA TELEFONIH SE PRIŽGE ISTA ŠTEVILKA.</div></div>
    <div class="grow" style="display:flex;flex-direction:column;gap:12px;min-width:0">
      <div class="cond" style="font-weight:800;font-size:${(g.name || '').length > 16 ? 56 : 76}px;line-height:.95">${esc(g.name || 'EKIPA ' + g.no)}</div>
      <div style="--hot:1;background:var(--bg);color:var(--paper);padding:12px 16px;display:flex;flex-direction:column;gap:4px"><div class="label acc">IDEJA</div><p style="margin:0;font-size:22px;line-height:1.3;font-weight:500">${esc(short(g.seed || 'Idejo izberejo skupaj.', 150))}</p></div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${CARDS.map((c) => `<div class="box" style="padding:10px 12px;display:flex;flex-direction:column;gap:3px"><div class="label" style="font-size:11px">${c.tag}</div><div style="font-size:16px;line-height:1.3">${esc(short(cv[c.id] || '–', 90))}</div></div>`).join('')}</div>
      <div class="two" style="gap:8px">
        <div class="box" style="padding:10px 12px;display:flex;flex-direction:column;gap:3px"><div class="label acc" style="font-size:11px">ZAKAJ VI</div><p style="margin:0;font-size:15px;line-height:1.35">${esc(short(g.info?.why || '', 160))}</p></div>
        <div style="--hot:1;background:var(--orange);color:var(--bg);padding:10px 12px;display:flex;flex-direction:column;gap:3px"><div class="label orange" style="font-size:11px">OPOZORILO</div><p style="margin:0;font-size:15px;line-height:1.35">${esc(g.info?.warn || '')}</p></div>
      </div>
    </div>
  </section>
  ${foot(`EKIPA ${g.no}: DVIGNITE TELEFONE IN SE POIŠČITE.`, k < groups.length ? 'NASLEDNJA EKIPA' : 'POVZETEK')}`;
}

function vDone() {
  const groups = H.d.groups || [];
  return `${head()}
  <section class="between" style="align-items:flex-end"><h1 style="font-size:52px">${plSl(groups.length,'ekipa','ekipi','ekipe','ekip')}, ${plSl(groups.length,'startup','startupa','startupi','startupov')}.</h1><button class="btn ghost" data-csv style="height:44px;font-size:18px">PRENESI CSV</button></section>
  <section style="overflow:hidden"><table class="sum"><thead><tr><th>ŠT.</th><th>IME</th><th>IDEJA</th><th>ZA KOGA</th></tr></thead><tbody>
    ${groups.map((g) => `<tr><td class="cond acc" style="font-weight:800;font-size:26px">${g.no}</td><td class="cond" style="font-weight:700;font-size:20px">${esc(g.name || '')}</td><td style="font-size:15px">${esc(short(g.seed || '–', 80))}</td><td style="font-size:14px" class="muted">${esc(short(g.canvas?.who || '–', 50))}</td></tr>`).join('')}
  </tbody></table></section>
  ${foot('V CSV SO VSE KARTICE IN STOPNJE AMBICIJ. SAMO ZA MOJSTRA.', '')}`;
}

function csv() {
  const groups = H.d.groups || [];
  const q = (s) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const rows = [['ekipa', 'ime', 'ideja', 'kdo', 'kako_danes', 'najmanjsa_verzija', 'zakaj_10_eur', 'clanov', 'stopnja', 'ujemanje', 'zakaj', 'opozorilo']]
    .concat(groups.map((g) => [g.no, g.name, g.seed, g.canvas?.who, g.canvas?.today, g.canvas?.mvp, g.canvas?.pay, g.members.length, AMBITION_LABEL[g.ambition], g.info?.match, g.info?.why, g.info?.warn]));
  const blob = new Blob(['﻿' + rows.map((r) => r.map(q).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ss${TITLE_YEAR}-${H.code}-ekipe.csv`;
  a.click();
}

boot();

function plSl(n,a,b,c,d){const m=n%100;return n+' '+(m===1?a:m===2?b:(m===3||m===4)?c:d);}
