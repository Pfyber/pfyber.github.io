// Projektor (oder) + upravljanje igre
import { createApi } from './api.js';
import { matchGroups } from './match.js';
import { CATS, catById, GENRES, QUESTIONS, PHASES, DURATION, AMBITION_LABEL, BAR_COLORS, TITLE_YEAR, season, newRoomCode, esc, short, fmtTime, phaseIndex } from './content.js';

const stage = document.getElementById('stage');
const tools = document.getElementById('tools');
const H = {
  api: null, code: null, room: null, d: {}, quizStats: false, seen: new Set(), lastHtml: '', busy: false,
  forgeUntil: 0,
};

// ------------------------------------------------------------ skaliranje
function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `scale(${s})`;
}
addEventListener('resize', fit);
fit();

// ------------------------------------------------------------ zagon
async function boot() {
  try { H.api = await createApi(); } catch (e) {
    stage.innerHTML = `<h1>Napaka pri povezavi</h1><p class="orange mono">${esc(e.message)}</p><p class="muted">V Supabase vklopi anonimno prijavo (Authentication → Sign In / Providers).</p>`;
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
  H.api.watchRoom(H.code, (r) => { if (r) { const changed = r.phase !== H.room?.phase || r.step !== H.room?.step; H.room = r; if (changed) { H.lastHtml = ''; H.seen = new Set(); } refresh(); } });
  setInterval(refresh, 2000);
  setInterval(tick, 250);
  if (H.api.mode === 'demo') setInterval(() => { if (H.d.bots) H.api.botTick(H.code); }, 1200);
}

async function newRoom() {
  for (let i = 0; i < 6; i++) {
    const code = newRoomCode();
    try { return await H.api.createRoom(code); } catch (e) { /* koda zasedena, poskusi drugo */ }
  }
  throw new Error('Sobe ni bilo mogoče ustvariti.');
}

function drawTools() {
  tools.innerHTML = `<button data-a="menu" title="Orodja">···</button><span id="tl" style="display:none;gap:6px">
    <button data-a="next">NAPREJ (PRESLEDNICA)</button>
    <button data-a="plus">+60 S</button>
    <button data-a="new">NOVA SOBA</button>
    ${H.api.mode === 'demo' ? '<button data-a="bots">+6 BOTOV</button><button data-a="reset">PONASTAVI DEMO</button>' : ''}</span>`;
  tools.onclick = async (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'menu') { const tl = document.getElementById('tl'); tl.style.display = tl.style.display === 'none' ? 'flex' : 'none'; }
    if (a === 'next') next();
    if (a === 'plus' && H.room.ends_at) await H.api.setRoom(H.code, { ends_at: new Date(Math.max(Date.now(), new Date(H.room.ends_at)) + 60000).toISOString() });
    if (a === 'new' && confirmish('Res nova soba? Trenutna igra ostane shranjena.')) { localStorage.removeItem('ss27-host-room'); location.href = location.pathname + (location.search.includes('demo') ? '?demo' : ''); }
    if (a === 'bots') { await H.api.addBots(H.code, 6); H.d.bots = true; refresh(); }
    if (a === 'reset') { await H.api.resetDemo(); localStorage.removeItem('ss27-host-room'); location.reload(); }
  };
}
// brez blokirajočih dialogov: dvojni klik v 3 s potrdi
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
});
stage.addEventListener('click', (e) => { if (e.target.closest('[data-next]')) next(); if (e.target.closest('[data-csv]')) csv(); });

// ------------------------------------------------------------ prehodi
const endsIn = (sec) => new Date(Date.now() + sec * 1000).toISOString();

async function next() {
  if (H.busy || !H.room) return;
  H.busy = true;
  try {
    const r = H.room;
    const set = (p) => H.api.setRoom(H.code, p);
    switch (r.phase) {
      case 'lobby': await set({ phase: 'problems', step: 0, ends_at: endsIn(DURATION.problems) }); break;
      case 'problems': await set({ phase: 'ideas', step: 0, ends_at: endsIn(DURATION.ideas) }); break;
      case 'ideas': H.quizStats = false; await set({ phase: 'quiz', step: 0, ends_at: endsIn(DURATION.quiz) }); break;
      case 'quiz':
        if (!H.quizStats) { H.quizStats = true; H.lastHtml = ''; await set({ ends_at: new Date().toISOString() }); break; }
        H.quizStats = false;
        if (r.step + 1 < QUESTIONS.length) await set({ step: r.step + 1, ends_at: endsIn(DURATION.quiz) });
        else await set({ phase: 'bids', step: 0, ends_at: endsIn(DURATION.bids) });
        break;
      case 'bids': await runMatch(); break;
      case 'match': await set({ phase: 'g_ideas', step: 0, ends_at: endsIn(DURATION.g_ideas) }); break;
      case 'g_ideas': await pickWinners('idea', 'seed'); await set({ phase: 'g_name', step: 0, ends_at: endsIn(DURATION.g_name) }); break;
      case 'g_name': await pickWinners('name', 'name'); await set({ phase: 'reveal', step: 0, ends_at: null }); break;
      case 'reveal': {
        const n = (await H.api.groups(H.code)).length;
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

async function runMatch() {
  H.forgeUntil = Date.now() + 4200;
  await H.api.setRoom(H.code, { phase: 'match', step: 0, ends_at: null });
  const [players, problems, pv, ideas, iv] = await Promise.all([
    H.api.players(H.code), H.api.problems(H.code), H.api.problemVotes(H.code), H.api.ideas(H.code), H.api.ideaVotes(H.code),
  ]);
  const likes = { problems: new Map(), ideas: new Map() };
  const add = (m, k, v) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
  problems.forEach((p) => add(likes.problems, p.author, p.id));
  pv.forEach((v) => add(likes.problems, v.voter, v.problem_id));
  ideas.forEach((i) => add(likes.ideas, i.author, i.id));
  iv.forEach((v) => add(likes.ideas, v.voter, v.idea_id));
  const groups = matchGroups(players, likes, { problems: new Map(problems.map((p) => [p.id, p])) });
  await H.api.writeGroups(H.code, groups);
  await H.api.setRoom(H.code, { step: 1 }); // sproži osvežitev pri vseh
}

async function pickWinners(kind, field) {
  const [groups, items, votes] = await Promise.all([H.api.groups(H.code), H.api.items(H.code), H.api.itemVotes(H.code)]);
  for (const g of groups) {
    const list = items.filter((i) => i.group_no === g.no && i.kind === kind)
      .map((i) => ({ ...i, v: votes.filter((x) => x.item_id === i.id).length, r: Math.random() }))
      .sort((a, b) => b.v - a.v || b.r - a.r);
    const val = list[0]?.body || (field === 'name' ? 'SKUPINA ' + g.no : null);
    await H.api.updateGroup(H.code, g.no, { [field]: val });
  }
}

// ------------------------------------------------------------ podatki
async function refresh() {
  if (!H.room) return;
  const a = H.api, c = H.code, p = H.room.phase;
  try {
    const need = {
      lobby: ['players'],
      problems: ['players', 'problems', 'pv'],
      ideas: ['players', 'ideas', 'iv', 'problems'],
      quiz: ['players'],
      bids: ['players'],
      match: ['groups', 'players'],
      g_ideas: ['groups', 'items', 'votes'],
      g_name: ['groups', 'items', 'votes'],
      reveal: ['groups', 'items', 'votes'],
      done: ['groups', 'items', 'votes'],
    }[p] || [];
    const fetchers = { players: a.players, problems: a.problems, pv: a.problemVotes, ideas: a.ideas, iv: a.ideaVotes, groups: a.groups, items: a.items, votes: a.itemVotes };
    const res = await Promise.all(need.map((k) => fetchers[k].call(a, c)));
    need.forEach((k, i) => { H.d[k] = res[i]; });
    if (H.d.players) H.d.bots = H.d.players.some((x) => x.bot);
  } catch (e) { /* omrežje: naslednjič */ }
  render();
}

// ------------------------------------------------------------ izris
function head(label) {
  const n = phaseIndex(H.room.phase);
  return `<header><div class="wm">STARTUP SIMULATOR <span class="lime">${TITLE_YEAR}</span></div>
    <div class="phasebar"><span class="label" style="margin-right:10px">${label}</span>${[1, 2, 3, 4, 5, 6].map((i) => `<div class="${i <= n ? 'on' : ''}"></div>`).join('')}</div></header>`;
}
const foot = (text, btn) => `<footer><div class="label">${text}</div>${btn ? `<button class="btn" data-next>${btn}</button>` : ''}</footer>`;
const stat = (label, val, o = false, id = '') => `<div class="stat ${o ? 'o' : ''}"><span class="label" style="font-size:11px;${o ? 'color:var(--orange)' : ''}">${label}</span><b ${id ? `id="${id}"` : ''}>${val}</b></div>`;
const timerStat = () => stat('ČAS', '', true, 'ht');

function render() {
  const r = H.room;
  const views = { lobby: vLobby, problems: vProblems, ideas: vIdeas, quiz: vQuiz, bids: vBids, match: vMatch, g_ideas: vGroups, g_name: vGroups, reveal: vReveal, done: vDone };
  const out = (views[r.phase] || vLobby)();
  if (out !== H.lastHtml) {
    H.lastHtml = out;
    stage.innerHTML = out;
    if (r.phase === 'lobby') drawQR();
    tick();
  }
}

function tick() {
  const el = document.getElementById('ht');
  const r = H.room;
  if (!r) return;
  const left = r.ends_at ? (new Date(r.ends_at) - Date.now()) / 1000 : null;
  if (el) el.textContent = left == null ? '–' : fmtTime(left);
  if (r.phase === 'quiz' && !H.quizStats && left != null && left <= 0) { H.quizStats = true; render(); }
  if (r.phase === 'match' && H.forgeUntil && Date.now() > H.forgeUntil) { H.forgeUntil = 0; render(); }
}

function joinUrl() {
  const base = location.href.split('?')[0].replace(/host\.html$/, '');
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

function vLobby() {
  const n = (H.d.players || []).length;
  const shown = joinUrl().replace(/^https?:\/\//, '').split('?')[0].replace(/\/$/, '');
  return `${head(`SEZONA ${season()} · KOVANJE SKUPIN${H.api.mode === 'demo' ? ' · DEMO' : ''}`)}
  <section style="display:flex;gap:40px;align-items:stretch">
    <div class="grow" style="display:flex;flex-direction:column;gap:12px;justify-content:center">
      <div class="label">PRIDRUŽI SE NA</div>
      <div class="cond" style="font-weight:700;font-size:${shown.length > 28 ? 40 : 52}px;line-height:1">${esc(shown)}</div>
      <div class="row" style="gap:10px;margin-top:6px">
        ${H.code.split('').map((ch) => `<div class="letter">${ch}</div>`).join('')}
        <div style="margin-left:18px;display:flex;flex-direction:column;gap:6px"><div class="label">TELEFONOV V SOBI</div><div class="cond lime" style="font-weight:800;font-size:56px;line-height:1">${n}</div></div>
      </div>
      <p class="muted" style="margin:4px 0 0;font-size:18px">Brez imena, brez računa. Nihče ne ve, kaj si napisal.</p>
    </div>
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px"><div class="qr" id="qr"></div><div class="label">SKENIRAJ</div></div>
  </section>
  <section style="display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--line);padding-top:14px">
    <div class="label">DANES NAS ČAKA</div>
    <div class="grid6">${PHASES.map((p) => `<div class="box" style="padding:12px;display:flex;flex-direction:column;gap:6px"><div class="label lime">${p.n}</div><div class="cond" style="font-weight:700;font-size:22px;line-height:1">${p.t}</div><div class="muted" style="font-size:14px;line-height:1.3">${p.d}</div></div>`).join('')}</div>
  </section>
  ${foot('SVOJO SKUPINO IZVEŠ ŠELE NA KONCU. PO ŠTEVILKI.', 'ZAČNI')}`;
}

function cardsHtml(list, render) {
  return list.map((x, i) => {
    const fresh = !H.seen.has(x.id);
    H.seen.add(x.id);
    return render(x, i, fresh);
  }).join('');
}

function vProblems() {
  const probs = H.d.problems || [], pv = H.d.pv || [];
  const cnt = (id) => pv.filter((v) => v.problem_id === id).length;
  const ranked = probs.map((p) => ({ ...p, v: cnt(p.id) })).sort((a, b) => b.v - a.v || b.created_at.localeCompare(a.created_at)).slice(0, 12);
  return `${head('FAZA 1 / 6 · ZID PROBLEMOV')}
  <section class="between" style="align-items:flex-end;gap:32px">
    <div style="display:flex;flex-direction:column;gap:10px"><h1 style="font-size:40px">Kaj jezi tebe, tvojo družino, prijatelje ali tvojo sceno?</h1>
      <div class="row mono" style="gap:16px;font-size:12px">${CATS.map((c) => `<span style="color:${c.color}">■ ${c.label}</span>`).join('')}</div></div>
    <div class="row" style="gap:10px;flex-shrink:0">${stat('PROBLEMOV', probs.length)}${stat('GLASOV', pv.length)}${timerStat()}</div>
  </section>
  ${ranked.length ? `<section class="grid4">${cardsHtml(ranked, (p, i, fresh) => {
    const c = catById[p.cat] || CATS[0];
    const hot = i < 3 && p.v > 0;
    return `<div class="pcard ${hot ? 'hot' : ''}" style="${fresh ? '' : 'animation:none'}"><div class="between"><span class="label" style="font-size:11px;color:${c.color}">${c.label}</span><span class="mono" style="font-weight:700;font-size:15px;color:${hot ? 'var(--lime)' : 'var(--muted)'}">+${p.v}</span></div><div style="font-size:16px;line-height:1.3">${esc(short(p.body, 110))}</div></div>`;
  })}</section>` : `<div class="center muted" style="font-size:24px">Zid je prazen. Prvi problem bo legendaren.</div>`}
  ${foot(`${(H.d.players || []).length} TELEFONOV · PIŠI NA TELEFONU. GLASUJ ZA PROBLEME, KI JEZIJO TUDI TEBE.`, 'NA IDEJE')}`;
}

function vIdeas() {
  const ideas = H.d.ideas || [], iv = H.d.iv || [], probs = new Map((H.d.problems || []).map((p) => [p.id, p]));
  const cnt = (id) => iv.filter((v) => v.idea_id === id).length;
  const ranked = ideas.map((i) => ({ ...i, v: cnt(i.id) })).sort((a, b) => b.v - a.v || a.created_at.localeCompare(b.created_at));
  const top = ranked.slice(0, 5);
  const max = Math.max(1, ...top.map((t) => t.v));
  const fresh = ideas.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).filter((i) => !top.includes(i)).slice(0, 5);
  return `${head('FAZA 2 / 6 · TOVARNA IDEJ')}
  <section class="between" style="align-items:flex-end;gap:32px"><h1 style="font-size:40px">Kakšna aplikacija bi to rešila?</h1>
    <div class="row" style="gap:10px;flex-shrink:0">${stat('IDEJ', ideas.length)}${stat('GLASOV', iv.length)}${timerStat()}</div></section>
  <section style="display:flex;gap:24px">
    <div class="grow" style="display:flex;flex-direction:column;gap:8px"><div class="label lime">LESTVICA</div>
      ${top.length ? top.map((t, i) => `<div class="box" style="padding:10px 14px;display:flex;gap:14px;align-items:center;${i === 0 && t.v ? 'border-color:var(--lime)' : ''}">
        <div class="cond" style="font-weight:800;font-size:30px;width:28px;color:${i === 0 && t.v ? 'var(--lime)' : 'var(--muted)'}">${i + 1}</div>
        <div class="grow" style="display:flex;flex-direction:column;gap:4px"><div style="font-size:18px;font-weight:500;line-height:1.25">${esc(short(t.body, 90))}</div>
        <div class="label" style="font-size:11px">${t.problem_id && probs.get(t.problem_id) ? 'REŠUJE: ' + esc(short(probs.get(t.problem_id).body, 60)).toUpperCase() : 'PROSTA IDEJA'}</div></div>
        <div style="width:120px;display:flex;flex-direction:column;gap:4px;align-items:flex-end"><div class="mono lime" style="font-weight:700;font-size:16px">+${t.v}</div><div class="thin" style="width:100%"><div style="width:${Math.round(t.v / max * 100)}%"></div></div></div>
      </div>`).join('') : '<div class="muted" style="font-size:22px">Še nobene ideje. Telefoni v roke.</div>'}
    </div>
    <aside style="width:320px;display:flex;flex-direction:column;gap:8px"><div class="label">PRAVKAR PADLO NOTER</div>
      ${fresh.map((f) => `<div style="border:1px dashed var(--line);padding:10px 12px;font-size:16px;line-height:1.3;color:#C9CDD2">${esc(short(f.body, 90))}</div>`).join('')}
    </aside>
  </section>
  ${foot('VSAK IMA 5 GLASOV. ISTI GLASOVI = VEČJA MOŽNOST, DA STE SKUPAJ.', 'NA VPRAŠALNIK')}`;
}

function vQuiz() {
  const q = QUESTIONS[H.room.step];
  const players = H.d.players || [];
  const answered = players.filter((p) => p.answers?.[q.id] != null);
  if (!H.quizStats && players.length && answered.length === players.length) { H.quizStats = true; }
  const label = `FAZA 3 / 6 · VPRAŠANJE ${H.room.step + 1} / ${QUESTIONS.length}`;
  if (!H.quizStats) {
    return `${head(label)}
    <section class="between" style="align-items:flex-start;gap:32px">
      <div style="display:flex;flex-direction:column;gap:10px"><div class="label orange">${esc(q.tag)}</div><h1 style="font-size:60px">${esc(q.q)}</h1></div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;flex-shrink:0"><div class="label orange">ČAS</div><div class="cond orange" id="ht" style="font-weight:800;font-size:96px;line-height:1"></div></div>
    </section>
    <section class="grid4" style="grid-template-columns:repeat(${q.o.length},minmax(0,1fr))">${q.o.map((o, i) => `<div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><div class="mono" style="font-size:20px;font-weight:700;color:${BAR_COLORS[i]}">${'ABCD'[i]}</div><div style="font-size:24px;font-weight:500;line-height:1.25">${esc(o)}</div></div>`).join('')}</section>
    <section style="display:flex;flex-direction:column;gap:8px"><div class="between"><div class="label">ODGOVORI</div><div class="cond" style="font-weight:800;font-size:32px"><span class="lime">${answered.length}</span> / ${players.length}</div></div>
      <div class="thin"><div style="width:${players.length ? Math.round(answered.length / players.length * 100) : 0}%"></div></div></section>
    ${foot('ODGOVARJAJ NA TELEFONU. ANONIMNO.', 'POKAŽI IZID')}`;
  }
  const counts = q.o.map((_, i) => answered.filter((p) => p.answers[q.id] === i).length);
  const total = answered.length || 1;
  const pct = counts.map((c) => Math.round((c / total) * 100));
  const topI = counts.indexOf(Math.max(...counts));
  const comment = answered.length ? q.c[topI].replace('{p}', pct[topI]) : 'Nihče ni odgovoril. Tudi to je odgovor.';
  const nextQ = QUESTIONS[H.room.step + 1];
  return `${head(label)}
  <section style="display:flex;flex-direction:column;gap:8px"><div class="label orange">${esc(q.tag)}</div><h1 style="font-size:48px">${esc(q.q)}</h1></section>
  <section style="display:flex;gap:32px">
    <div class="grow" style="display:flex;flex-direction:column;gap:14px">${q.o.map((o, i) => `<div style="display:flex;flex-direction:column;gap:6px">
      <div class="between" style="align-items:baseline"><div style="font-size:20px;font-weight:500"><span class="mono muted" style="margin-right:10px">${'ABCD'[i]}</span>${esc(o)}</div><div class="cond" style="font-weight:800;font-size:32px;color:${BAR_COLORS[i]}">${pct[i]} %</div></div>
      <div class="bar"><div style="width:${pct[i]}%;background:${BAR_COLORS[i]}"></div></div></div>`).join('')}</div>
    <aside style="width:340px;display:flex;flex-direction:column;gap:14px">
      <div style="border:1px solid var(--lime);padding:18px;display:flex;flex-direction:column;gap:10px"><div class="label lime">MOJSTER</div><p style="margin:0;font-size:22px;line-height:1.3;font-weight:500">${esc(comment)}</p></div>
      <div class="two" style="gap:10px">${stat('ODGOVORI', `${answered.length}/${players.length}`)}${stat('NAJPOGOSTEJE', answered.length ? 'ABCD'[topI] : '–')}</div>
      <div class="label" style="line-height:1.5">ODGOVORI SO ANONIMNI. VIDI SE SAMO RAZRED KOT CELOTA.</div>
    </aside>
  </section>
  ${foot(nextQ ? 'NASLEDNJE: ' + esc(nextQ.tag) : 'NASLEDNJE: KAJ GRADIŠ', 'NAPREJ')}`;
}

function vBids() {
  const players = H.d.players || [];
  const done = players.filter((p) => p.bids && Object.keys(p.bids).length);
  const sum = Object.fromEntries(GENRES.map((g) => [g.id, done.reduce((s, p) => s + (+p.bids[g.id] || 0), 0)]));
  const max = Math.max(1, ...Object.values(sum));
  const ranked = GENRES.slice().sort((a, b) => sum[b.id] - sum[a.id]);
  const lead = ranked[0];
  return `${head('FAZA 4 / 6 · KAJ GRADIŠ')}
  <section class="between" style="align-items:flex-end;gap:32px"><div style="display:flex;flex-direction:column;gap:8px"><div class="label orange">ŽANRSKA DRAŽBA</div><h1>Trg žanrov v živo</h1></div>
    <div class="row" style="gap:10px;flex-shrink:0">${stat('PONUDB', `${done.length}/${players.length}`)}${timerStat()}</div></section>
  <section style="display:flex;gap:32px">
    <div class="grow" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 28px">${ranked.map((g, i) => `<div style="display:flex;flex-direction:column;gap:5px">
      <div class="between"><div style="font-size:19px;font-weight:500">${g.label}</div><div class="mono" style="font-weight:700;font-size:16px;color:${i === 0 && sum[g.id] ? 'var(--lime)' : 'var(--muted)'}">${sum[g.id]}</div></div>
      <div class="thin" style="height:10px"><div style="width:${Math.round(sum[g.id] / max * 100)}%;background:${i === 0 ? 'var(--lime)' : 'var(--text)'}"></div></div></div>`).join('')}</div>
    <aside style="width:300px"><div style="border:1px solid var(--lime);padding:18px;display:flex;flex-direction:column;gap:10px"><div class="label lime">MOJSTER</div>
      <p style="margin:0;font-size:22px;line-height:1.3;font-weight:500">${done.length && sum[lead.id] ? `${esc(lead.label)} vodi s ${sum[lead.id]} kovanci. Trg je spregovoril.` : 'Trg je tih. Kovanci čakajo.'}</p></div></aside>
  </section>
  ${foot('VSAK IMA 100 KOVANCEV. NA KONCU KUJEMO SKUPINE.', 'KUJ SKUPINE')}`;
}

function vMatch() {
  const groups = H.d.groups || [];
  if (H.forgeUntil > Date.now() || !groups.length) {
    return `${head('FAZA 5 / 6 · KOVANJE')}
    <div class="center" style="gap:24px"><div class="forge spark">KUJEMO SKUPINE</div>
    <div class="muted" style="font-size:24px">Problemi × ideje × odgovori × kovanci</div><div class="label pulse">NIHČE NE VE, KDO JE S KOM</div></div>`;
  }
  const s3 = groups.filter((g) => g.members.length === 3).length, s4 = groups.filter((g) => g.members.length === 4).length;
  const other = groups.length - s3 - s4;
  return `${head('FAZA 5 / 6 · KOVANJE')}
  <section style="display:flex;flex-direction:column;gap:10px"><div class="label lime">SKOVANO</div><h1 style="font-size:64px">${groups.length} anonimnih skupin.</h1>
    <div class="muted" style="font-size:22px">${(H.d.players || []).length} ljudi · ${s3} × 3${s4 ? ` · ${s4} × 4` : ''}${other ? ` · ${other} drugih` : ''}. Telefoni že vedo, kam spadajo.</div></section>
  <section class="grid4">${groups.map((g, i) => `<div class="pcard" style="animation-delay:${i * 90}ms;animation-fill-mode:backwards"><div class="between"><span class="label">SKUPINA ?</span><span class="row" style="gap:3px">${g.members.map(() => '<span style="width:10px;height:10px;background:var(--text);display:inline-block"></span>').join('')}</span></div><div class="cond" style="font-weight:800;font-size:44px;line-height:1">${g.info?.match ?? '–'} %</div><div class="label" style="font-size:11px">UJEMANJE</div></div>`).join('')}</section>
  ${foot('NASLEDNJE: V SKUPINI ANONIMNO METATE IDEJE.', 'ZAČNI DELO V SKUPINAH')}`;
}

function vGroups() {
  const kind = H.room.phase === 'g_ideas' ? 'idea' : 'name';
  const groups = H.d.groups || [], items = H.d.items || [];
  const cnt = (no) => items.filter((i) => i.group_no === no && i.kind === kind).length;
  const max = Math.max(1, ...groups.map((g) => cnt(g.no)));
  const total = items.filter((i) => i.kind === kind).length;
  const steps = [['KORAK 1 · IDEJE', kind === 'idea'], ['KORAK 2 · IME', kind === 'name']];
  return `${head('FAZA 5 / 6 · ANONIMNE SKUPINE')}
  <section class="between" style="align-items:flex-end;gap:32px">
    <div style="display:flex;flex-direction:column;gap:12px"><h1>${kind === 'idea' ? 'Skupine kujejo. Nihče ne ve, kdo je s kom.' : 'Skupine iščejo ime.'}</h1>
      <div class="row">${steps.map(([t, on]) => `<div class="mono" style="padding:6px 12px;font-size:12px;${on ? 'background:var(--lime);color:var(--bg);font-weight:700' : 'border:1px solid var(--line);color:var(--muted)'}">${t}</div>`).join('')}</div></div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;flex-shrink:0"><div class="label orange">DO KONCA KORAKA</div><div class="cond orange" id="ht" style="font-weight:800;font-size:72px;line-height:1"></div></div>
  </section>
  <section class="grid4" style="gap:12px">${groups.map((g) => {
    const n = cnt(g.no), lead = n === max && n > 0;
    return `<div class="box" style="padding:14px;display:flex;flex-direction:column;gap:10px;${lead ? 'border-color:var(--lime)' : ''}">
      <div class="between" style="align-items:center"><span class="label">SKUPINA ?</span><span class="row" style="gap:3px">${g.members.map(() => '<span style="width:10px;height:10px;background:var(--text);display:inline-block"></span>').join('')}</span></div>
      <div class="row" style="align-items:baseline"><div class="cond" style="font-weight:800;font-size:56px;line-height:.9;${lead ? 'color:var(--lime)' : ''}">${n}</div><div class="label">${kind === 'idea' ? 'IDEJ' : 'IMEN'}</div></div>
      <div class="thin"><div style="width:${Math.round(n / max * 100)}%;${lead ? '' : 'background:var(--text)'}"></div></div></div>`;
  }).join('')}</section>
  ${foot(`${groups.length} SKUPIN · SKUPAJ ${total} ${kind === 'idea' ? 'IDEJ' : 'PREDLOGOV IMEN'}`, kind === 'idea' ? 'NA IMENA' : 'NA RAZKRITJE')}`;
}

function vReveal() {
  const groups = H.d.groups || [];
  const k = H.room.step;
  if (k === 0) {
    return `${head('FAZA 6 / 6 · RAZKRITJE')}
    <div class="center" style="gap:20px"><div class="forge">RAZKRITJE</div><div class="muted" style="font-size:28px">${groups.length} skupin. Telefone v roke. Ko se prižge tvoja številka, poišči svoje.</div></div>
    ${foot('ŠTEVILKE GREDO PO VRSTI.', 'PRVA SKUPINA')}`;
  }
  const g = groups.find((x) => x.no === k);
  if (!g) return vDone();
  const items = H.d.items || [];
  const ideas = items.filter((i) => i.group_no === g.no && i.kind === 'idea').length;
  const names = items.filter((i) => i.group_no === g.no && i.kind === 'name').length;
  return `${head(`FAZA 6 / 6 · RAZKRITJE ${k} / ${groups.length}`)}
  <section style="display:flex;gap:32px;flex:1">
    <div style="width:300px;display:flex;flex-direction:column;gap:10px"><div class="bignum"><div class="between mono" style="font-weight:700;font-size:13px;letter-spacing:.08em"><span>SKUPINA</span><span>${g.members.length} ČLANI</span></div>
      <div class="cond" style="font-weight:800;font-size:${g.no > 9 ? 220 : 300}px;line-height:.8;text-align:center">${g.no}</div></div>
      <div class="label" style="line-height:1.5">NA TELEFONIH SE PRIŽGE ISTA ŠTEVILKA.</div></div>
    <div class="grow" style="display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;flex-direction:column;gap:4px"><div class="label">IME, KI SO GA IZBRALI</div><div class="cond" style="font-weight:800;font-size:${(g.name || '').length > 16 ? 64 : 88}px;line-height:.95">${esc(g.name || 'SKUPINA ' + g.no)}</div></div>
      <div style="border:1px solid var(--lime);padding:16px 18px;display:flex;flex-direction:column;gap:6px"><div class="label lime">SEME IDEJE</div><p style="margin:0;font-size:24px;line-height:1.3;font-weight:500">${esc(g.seed || 'Seme bodo izbrali skupaj.')}</p></div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">${stat('IDEJ V SKUPINI', ideas)}${stat('PREDLOGOV IMEN', names)}${stat('UJEMANJE', (g.info?.match ?? '–') + ' %')}</div>
      <div class="two" style="gap:10px">
        <div class="box" style="background:none;padding:12px 14px;display:flex;flex-direction:column;gap:4px"><div class="label lime">ZAKAJ VI</div><p style="margin:0;font-size:17px;line-height:1.35">${esc(g.info?.why || '')}</p></div>
        <div style="border:1px solid var(--orange);padding:12px 14px;display:flex;flex-direction:column;gap:4px"><div class="label orange">OPOZORILO</div><p style="margin:0;font-size:17px;line-height:1.35">${esc(g.info?.warn || '')}</p></div>
      </div>
    </div>
  </section>
  ${foot(`SKUPINA ${g.no}: DVIGNITE TELEFONE IN SE POIŠČITE.`, k < groups.length ? 'NASLEDNJA SKUPINA' : 'POVZETEK')}`;
}

function vDone() {
  const groups = H.d.groups || [];
  return `${head('KONEC · POVZETEK')}
  <section class="between" style="align-items:flex-end"><h1 style="font-size:56px">${groups.length} ekip je skovanih.</h1><button class="btn ghost" data-csv style="height:44px;font-size:18px">PRENESI CSV</button></section>
  <section style="overflow:hidden"><table class="sum"><thead><tr><th>ŠT.</th><th>IME</th><th>SEME IDEJE</th><th>ČLANOV</th></tr></thead><tbody>
    ${groups.map((g) => `<tr><td class="cond lime" style="font-weight:800;font-size:28px">${g.no}</td><td class="cond" style="font-weight:700;font-size:22px">${esc(g.name || '')}</td><td style="font-size:16px">${esc(short(g.seed || '–', 90))}</td><td class="mono">${g.members.length}</td></tr>`).join('')}
  </tbody></table></section>
  ${foot('STOPNJE AMBICIJ SO SAMO V CSV ZA MOJSTRA. EKIPE JIH VIDIJO NA SVOJIH TELEFONIH.', '')}`;
}

function csv() {
  const groups = H.d.groups || [];
  const q = (s) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const rows = [['skupina', 'ime', 'seme', 'clanov', 'stopnja', 'ujemanje', 'zakaj', 'opozorilo']]
    .concat(groups.map((g) => [g.no, g.name, g.seed, g.members.length, AMBITION_LABEL[g.ambition], g.info?.match, g.info?.why, g.info?.warn]));
  const blob = new Blob(['﻿' + rows.map((r) => r.map(q).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ss${TITLE_YEAR}-${H.code}-skupine.csv`;
  a.click();
}

boot();
