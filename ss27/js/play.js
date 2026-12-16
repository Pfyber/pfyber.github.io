// Telefon (kontroler)
import { createApi } from './api.js?v=6';
import {
  SCENES, sceneById, PROMPTS, promptById, promptColor, QUESTIONS, CARDS, DURATION, AMBITION_LABEL, TITLE_YEAR, TAGLINE,
  INVEST_TOTAL, INVEST_STEP, LEVEL_NAME, LEVEL_COLORS, season, esc, short, fmtTime, levelIndex, hashIdx,
} from './content.js?v=6';

const app = document.getElementById('app');
const S = {
  api: null,
  code: (new URLSearchParams(location.search).get('r') || localStorage.getItem('ss27-room') || '').toUpperCase(),
  room: null, me: null, screenKey: '', screen: null, poll: null,
  promptIdx: 0, flipOffset: 0,
};
const skipKey = () => 'ss27-skip-' + S.code;
const skipped = () => new Set(JSON.parse(localStorage.getItem(skipKey()) || '[]'));
const addSkip = (id) => { const s = skipped(); s.add(id); localStorage.setItem(skipKey(), JSON.stringify([...s])); };

const $ = (sel) => app.querySelector(sel);
const html = (s) => { app.innerHTML = s; };
const buzz = (ms = 60) => { try { navigator.vibrate?.(ms); } catch {} };
const uid = () => S.api.uid;

function header(sub = '') {
  const r = S.room;
  const n = levelIndex(r.phase);
  return `<div class="ticket"><span class="tn">${String(n).padStart(2, '0')}</span><span class="tt">${LEVEL_NAME[r.phase] || ''}${sub ? ' · ' + sub : ''}</span><span class="timer" id="tm"></span></div>
    <div class="timerbar"><div id="tb" style="width:0%"></div></div>`;
}
function totalFor(r) {
  if (r.phase === 'worst') return [DURATION.worst_write, DURATION.worst_vote, 60, DURATION.worst_flip][r.step] || 60;
  if (r.phase === 'g_canvas') return DURATION.g_canvas;
  return DURATION[r.phase] || 60;
}

// ------------------------------------------------------------ timer
setInterval(() => {
  const tm = document.getElementById('tm');
  const tb = document.getElementById('tb');
  if (!tm || !S.room?.ends_at) { if (tm) tm.textContent = ''; if (tb) tb.style.width = '0%'; return; }
  const left = (new Date(S.room.ends_at) - Date.now()) / 1000;
  tm.textContent = fmtTime(left);
  if (tb) tb.style.width = Math.max(0, Math.min(100, (left / totalFor(S.room)) * 100)) + '%';
  if (left <= 0 && S.screen?.timeout && !S.screen.timedOut) { S.screen.timedOut = true; S.screen.timeout(); }
}, 250);

// ------------------------------------------------------------ boot
async function boot() {
  try { S.api = await createApi(); } catch (e) {
    html(`<div class="phone"><div class="wordmark">STARTUP SIMULATOR <span class="acc">${TITLE_YEAR}</span></div><p class="err">${esc(e.message)}</p></div>`);
    return;
  }
  if (S.code) {
    const r = await S.api.getRoom(S.code).catch(() => null);
    if (r) return enter(S.code);
  }
  joinScreen();
}

function joinScreen(error = '') {
  S.screenKey = 'join';
  html(`<div class="phone">
    <div class="head" style="border-bottom:1px solid var(--line);padding-bottom:16px;gap:4px">
      <div class="label">SEZONA ${season()}${S.api?.mode === 'demo' ? ' · DEMO' : ''}</div>
      <div class="wordmark">STARTUP SIMULATOR <span class="acc">${TITLE_YEAR}</span></div>
    </div>
    <div class="head"><label class="label" for="code">KODA SOBE</label>
      <input id="code" class="code-input" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(S.code)}"></div>
    ${error ? `<div class="err">${esc(error)}</div>` : ''}
    <div class="box rules">
      <div class="label acc">PRAVILA IGRE</div>
      <div class="r"><span class="label">01</span><span>Vse je anonimno. Brez imena, brez vzdevka.</span></div>
      <div class="r"><span class="label">02</span><span>Butaste ideje so dovoljene. Celo zaželene.</span></div>
      <div class="r"><span class="label">03</span><span>Na koncu dobiš številko in poiščeš svojo ekipo.</span></div>
    </div>
    <div class="bottom">
      <button class="btn" id="go" style="height:64px;font-size:26px">VSTOPI</button>
      <div class="foot" style="text-align:center">TELEFON NE ZAPUŠČAJ STRANI DO KONCA.</div>
    </div>
  </div>`);
  const go = async () => {
    const code = $('#code').value.trim().toUpperCase();
    if (code.length !== 4) return joinScreen('Koda ima 4 znake.');
    const r = await S.api.getRoom(code).catch(() => null);
    if (!r) { S.code = code; return joinScreen('Te sobe ni. Preveri kodo na projektorju.'); }
    enter(code);
  };
  $('#go').onclick = go;
  $('#code').onkeydown = (e) => { if (e.key === 'Enter') go(); };
}

async function enter(code) {
  S.code = code;
  localStorage.setItem('ss27-room', code);
  history.replaceState(null, '', '?r=' + code + (S.api.mode === 'demo' && location.search.includes('demo') ? '&demo' : ''));
  S.me = await S.api.join(code);
  buzz();
  S.api.watchRoom(code, async (room) => {
    S.room = room;
    S.me = await S.api.me(code);
    route();
  });
}

// ------------------------------------------------------------ router
const SCREENS = () => ({
  lobby, scenes, pains, worst, slot, shark, vibe, match: forging,
  g_seed: () => groupVote('idea'), g_canvas: () => groupVote(CARDS[S.room.step]?.id || 'who'), g_name: () => groupVote('name'),
});
function route() {
  const r = S.room;
  if (!r) return joinScreen('Soba je bila zaprta.');
  let key = r.phase + ':' + r.step;
  if (r.phase === 'slot') key += ':' + (r.data?.slot?.twist || '');
  if (r.phase === 'reveal' || r.phase === 'done') key = 'reveal:' + (isRevealed() ? 'y' : 'n');
  if (['g_seed', 'g_canvas', 'g_name'].includes(r.phase) && !S.me?.group_no) key = 'nogroup';
  if (key === S.screenKey) return;
  S.screenKey = key;
  clearInterval(S.poll);
  S.poll = null;
  document.body.classList.remove('reveal-phone');
  document.body.style.setProperty('--acc', LEVEL_COLORS[levelIndex(r.phase)]);
  const fn = key.startsWith('reveal') ? revealScreen : key === 'nogroup' ? noGroup : SCREENS()[r.phase] || lobby;
  S.screen = fn() || {};
  if (S.screen.refresh) {
    S.screen.refresh();
    S.poll = setInterval(() => S.screen.refresh(), S.screen.every || 3000);
  }
  window.scrollTo(0, 0);
  if (r.phase !== 'lobby') buzz(40);
}
const isRevealed = () => S.room && S.me?.group_no && (S.room.phase === 'done' || S.me.group_no <= S.room.step);

function waitScreen(title, sub) {
  html(`<div class="phone">${header()}<div class="center">
    <div class="cond pulse acc" style="font-size:60px;font-weight:800;line-height:1">${title}</div>
    <div class="muted" style="font-size:18px">${sub}</div></div></div>`);
}

// ------------------------------------------------------------ 0 lobby
function lobby() {
  html(`<div class="phone">
    <div class="head" style="border-bottom:1px solid var(--line);padding-bottom:16px;gap:4px">
      <div class="label">SOBA ${esc(S.code)}</div>
      <div class="wordmark">STARTUP SIMULATOR <span class="acc">${TITLE_YEAR}</span></div>
    </div>
    <div class="center">
      <div class="cond acc" style="font-size:72px;font-weight:800;line-height:1">SI NOTRI</div>
      <div style="font-size:20px;line-height:1.35;max-width:320px">${esc(TAGLINE)}</div>
      <div class="label pulse">ČAKAMO OSTALE</div>
    </div>
    <div class="foot">VSE JE ANONIMNO. TVOJ TELEFON JE SAMO KONTROLER.</div>
  </div>`);
}

// ------------------------------------------------------------ 1 scene
function scenes() {
  let mine = [...(S.me?.scenes || [])];
  html(`<div class="phone">
    ${header()}
    <div><h1>V kateri sceni živiš?</h1><div class="muted" style="font-size:15px;margin-top:4px">Izberi vsaj 3 stvari, ki te zares zanimajo. Lahko tudi več. Tudi če niso »resne«.</div></div>
    <div class="scenes" id="grid"></div>
    <div class="bottom"><div class="label" id="st"></div></div>
  </div>`);
  const draw = () => {
    $('#grid').innerHTML = SCENES.map((s) => `<button class="${mine.includes(s.id) ? 'on' : ''}" data-s="${s.id}" >${esc(s.label)}</button>`).join('');
    $('#st').innerHTML = mine.length >= 3 ? `<span class="acc">IZBRANO ${mine.length} · SHRANJENO</span>` : `IZBERI ŠE ${3 - mine.length}`;
  };
  $('#grid').onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const s = b.dataset.s;
    mine = mine.includes(s) ? mine.filter((x) => x !== s) : [...mine, s];
    buzz(15);
    draw();
    await S.api.saveMe(S.code, { scenes: mine });
    S.me = { ...S.me, scenes: mine };
  };
  draw();
}

// ------------------------------------------------------------ 2 lov na bolečino
function pains() {
  const myScene = sceneById[(S.me?.scenes || [])[0]]?.label || 'tvoja scena';
  S.promptIdx = hashIdx(uid(), PROMPTS.length);
  html(`<div class="phone">
    ${header()}
    <div class="box" style="padding:14px;display:flex;flex-direction:column;gap:8px">
      <div class="between"><div class="label" id="ptag"></div><button class="linkbtn" id="nextp">DRUGA KARTICA ↻</button></div>
      <div style="font-family:var(--cond);font-weight:700;font-size:26px;line-height:1.1" id="pq"></div>
    </div>
    <label class="sr" for="pb">Tvoj problem</label>
    <textarea id="pb" class="field" maxlength="200"></textarea>
    <button class="btn ghost" id="send" style="height:48px;font-size:20px">VRZI NA ZID</button>
    <div class="between" style="border-top:1px solid var(--line);padding-top:12px"><div class="label">JEZI TUDI TEBE?</div><div class="label" id="pos"></div></div>
    <div id="deck"></div>
    <div class="foot bottom" id="stats"></div>
  </div>`);
  const drawPrompt = () => {
    const p = PROMPTS[S.promptIdx % PROMPTS.length];
    $('#ptag').textContent = p.tag;
    $('#ptag').style.color = promptColor(p.id);
    $('#pq').textContent = p.q.replace('{scene}', myScene);
    $('#pb').placeholder = p.hint;
  };
  $('#nextp').onclick = () => { S.promptIdx++; drawPrompt(); };
  drawPrompt();
  $('#send').onclick = async () => {
    const body = $('#pb').value.trim();
    if (body.length < 3) return;
    $('#send').disabled = true;
    try {
      await S.api.addProblem(S.code, PROMPTS[S.promptIdx % PROMPTS.length].id, body);
      $('#pb').value = '';
      buzz();
      S.promptIdx++;
      drawPrompt();
    } catch (e) { alert(e.message); }
    $('#send').disabled = false;
    scr.refresh();
  };
  let cardId = null;
  const scr = {
    async refresh() {
      const [list, votes] = await Promise.all([S.api.problems(S.code), S.api.problemVotes(S.code)]);
      const mineVotes = new Set(votes.filter((v) => v.voter === uid()).map((v) => v.problem_id));
      const sk = skipped();
      const mine = list.filter((p) => p.author === uid()).length;
      const others = list.filter((p) => p.author !== uid());
      const deck = others.filter((p) => !mineVotes.has(p.id) && !sk.has(p.id));
      $('#pos').textContent = others.length ? `${others.length - deck.length} / ${others.length}` : '';
      $('#stats').innerHTML = `NAPISAL SI ${mine} · »TUDI MENE« ${mineVotes.size}<br>${mine < 2 ? 'NAPIŠI VSAJ DVA. ' : ''}ISTI GLASOVI = VEČJA MOŽNOST, DA STE SKUPAJ.`;
      const top = deck[0];
      if (cardId === (top?.id || 'none')) return;
      cardId = top?.id || 'none';
      if (!top) {
        $('#deck').innerHTML = `<div class="box card"><div class="label">PRAZNO</div><div class="txt muted">Ni novih problemov. Napiši svojega.</div></div>`;
        return;
      }
      const p = promptById[top.cat];
      $('#deck').innerHTML = `<div class="box card"><div class="label" style="color:${promptColor(top.cat)}">${esc(p?.tag || '')}</div><div class="txt">${esc(top.body)}</div></div>
        <div class="two" style="margin-top:8px"><button class="btn dark" id="skip">PRESKOČI</button><button class="btn" id="like">TUDI MENE</button></div>`;
      $('#skip').onclick = () => { addSkip(top.id); cardId = null; scr.refresh(); };
      $('#like').onclick = async () => { buzz(30); await S.api.voteProblem(S.code, top.id); cardId = null; scr.refresh(); };
    },
  };
  return scr;
}

// ------------------------------------------------------------ 3 najslabša ideja
// Seznam »tvoje oddaje«, da vsak ve, kaj je že poslal in iz česa je nastalo.
function mineList(title, rows) {
  if (!rows.length) return '';
  return `<div class="mine"><div class="label">${title} · ${rows.length}</div>${rows.map((r) => `<div class="mine-row">${r.ctx ? `<div class="mine-ctx">${r.ctx}</div>` : ''}<div class="mine-body">${esc(r.body)}</div></div>`).join('')}</div>`;
}
const flash = (el, msg) => { el.textContent = msg; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); };

function worst() {
  const r = S.room;
  const hot = r.data?.hot || [];
  if (r.step === 0) {
    const p = hot.length ? hot[hashIdx(uid(), hot.length)] : null;
    html(`<div class="phone">
      ${header('PIŠI')}
      <div class="label">TVOJ PROBLEM</div>
      <div class="quote">${esc(p?.body || 'Izberi katerikoli problem z zidu.')}</div>
      <h1 style="font-size:30px">Napiši NAJSLABŠO možno aplikacijo za ta problem.</h1>
      <div class="muted" style="font-size:15px">Čim bolj neuporabno, nadležno, nevarno za živce. Bolj butasto = bolje.</div>
      <label class="sr" for="wb">Najslabša ideja</label>
      <textarea id="wb" class="field" maxlength="200" placeholder="Npr. app, ki te vsakih 5 minut zbudi, da preveri, ali spiš."></textarea>
      <button class="btn" id="send">ODDAJ GROZOTO</button>
      <div class="label acc" id="ok"></div>
      <div id="mine"></div>
    </div>`);
    const drawMine = async () => {
      const ideas = (await S.api.ideas(S.code)).filter((i) => i.author === uid() && i.kind === 'worst');
      $('#mine').innerHTML = mineList('TVOJE GROZOTE', ideas.map((i) => ({ body: i.body, ctx: 'ZA PROBLEM: ' + esc(short(i.meta?.problem || '', 60)) })));
    };
    $('#send').onclick = async () => {
      const body = $('#wb').value.trim();
      if (body.length < 3) return;
      $('#send').disabled = true;
      await S.api.addIdea(S.code, body, p?.id, 'worst', null, { problem: p?.body || '' }).catch((e) => alert(e.message));
      $('#wb').value = '';
      $('#send').disabled = false;
      buzz();
      flash($('#ok'), '✓ ODDANO. LAHKO NAPIŠEŠ ŠE ENO.');
      drawMine();
    };
    drawMine();
    return;
  }
  if (r.step === 1) {
    html(`<div class="phone">
      ${header('GLASUJ')}
      <h1>Katera je najbolj smešna?</h1>
      <div class="between"><div class="muted" style="font-size:15px">Imaš 3 glasove. Svojih ne vidiš.</div><div class="label acc" id="left"></div></div>
      <div class="list" id="list"></div>
    </div>`);
    const scr = {
      async refresh() {
        const [ideas, votes] = await Promise.all([S.api.ideas(S.code), S.api.ideaVotes(S.code)]);
        const mine = new Set(votes.filter((v) => v.voter === uid()).map((v) => v.idea_id));
        const left = 3 - mine.size;
        $('#left').textContent = `ŠE ${left} / 3`;
        const list = ideas.filter((i) => i.kind === 'worst' && i.author !== uid());
        $('#list').innerHTML = list.length ? list.map((i) => `<button class="pick ${mine.has(i.id) ? 'on' : ''}" data-id="${i.id}" ${!mine.has(i.id) && left <= 0 ? 'disabled' : ''}><span class="bx"></span><span class="t">${esc(i.body)}<span class="pick-ctx">ZA: ${esc(short(i.meta?.problem || '', 50))}</span></span></button>`).join('') : '<div class="muted">Še ni grozot.</div>';
        $('#list').onclick = async (e) => {
          const b = e.target.closest('.pick');
          if (!b || b.disabled) return;
          b.disabled = true;
          buzz(20);
          if (mine.has(b.dataset.id)) await S.api.unvoteIdea(S.code, b.dataset.id);
          else await S.api.voteIdea(S.code, b.dataset.id).catch(() => {});
          scr.refresh();
        };
      },
    };
    return scr;
  }
  if (r.step === 2) return waitScreen('GLEJ<br>PROJEKTOR', 'Razglašamo najbolj grozne ideje.');

  // step 3: obrni. Vsak dobi tujo grozoto; po oddaji samodejno naslednjo, ki je še ni obrnil.
  html(`<div class="phone">
    ${header('OBRNI')}
    <div class="between"><div class="label">GROZOTA, KI JO OBRAČAŠ</div><button class="linkbtn" id="other">PRESKOČI ↻</button></div>
    <div class="quote strike-wrap"><div id="wtxt">…</div><div class="label" id="wprob" style="margin-top:6px"></div></div>
    <h1 style="font-size:28px">Kaj je v njej skrito dobrega? Obrni jo v resno aplikacijo.</h1>
    <label class="sr" for="fb">Obrnjena ideja</label>
    <textarea id="fb" class="field" maxlength="200" placeholder="Aplikacija, ki …"></textarea>
    <button class="btn" id="send">ODDAJ OBRAT</button>
    <div class="label acc" id="ok"></div>
    <div id="mine"></div>
  </div>`);
  let cur = null;
  let pool = [];
  const pickOne = async (advance = false) => {
    const all = await S.api.ideas(S.code);
    const flipped = new Set(all.filter((i) => i.kind === 'flip' && i.author === uid()).map((i) => i.parent));
    pool = all.filter((i) => i.kind === 'worst' && i.author !== uid()).sort((a, b) => a.id.localeCompare(b.id));
    const open = pool.filter((w) => !flipped.has(w.id));
    const list = open.length ? open : pool;
    if (!list.length) { cur = null; $('#wtxt').textContent = 'Ni tujih grozot. Napiši svojo idejo.'; $('#wprob').textContent = ''; }
    else {
      if (advance) S.flipOffset++;
      cur = list[(hashIdx(uid(), list.length) + S.flipOffset) % list.length];
      $('#wtxt').textContent = cur.body;
      $('#wprob').textContent = cur.meta?.problem ? 'PROBLEM: ' + short(cur.meta.problem, 70) : '';
    }
    const mine = all.filter((i) => i.kind === 'flip' && i.author === uid());
    $('#mine').innerHTML = mineList('TVOJI OBRATI', mine.map((i) => ({ body: i.body, ctx: '<s>' + esc(short(i.meta?.worst || '', 60)) + '</s>' })));
  };
  $('#other').onclick = () => pickOne(true);
  pickOne();
  $('#send').onclick = async () => {
    const body = $('#fb').value.trim();
    if (body.length < 3) return;
    $('#send').disabled = true;
    const from = cur;
    await S.api.addIdea(S.code, body, from?.problem_id, 'flip', from?.id || null, { worst: from?.body || '', problem: from?.meta?.problem || '' }).catch((e) => alert(e.message));
    $('#fb').value = '';
    $('#send').disabled = false;
    buzz();
    flash($('#ok'), from ? `✓ OBRNIL SI »${short(from.body, 40)}«. TU JE NASLEDNJA.` : '✓ ODDANO.');
    pickOne();
  };
}

// ------------------------------------------------------------ 4 slot
function slot() {
  const s = S.room.data?.slot;
  if (!S.room.step || !s) return waitScreen('SLOT<br>MACHINE', 'Glej projektor. Mojster bo zavrtel kolesa.');
  const round = S.room.step;
  html(`<div class="phone">
    ${header(`VRTLJAJ ${round} / 4`)}
    <div class="slotcard">
      <div><span class="label">PROBLEM</span><div>${esc(s.problem)}</div></div>
      <div><span class="label">ZA SCENO</span><div class="acc">${esc(s.sceneLabel)}</div></div>
      <div><span class="label">TWIST</span><div class="twist">${esc(s.twist)}</div></div>
    </div>
    <h1 style="font-size:28px">Kakšna aplikacija bi to bila?</h1>
    <label class="sr" for="sb">Ideja</label>
    <textarea id="sb" class="field" maxlength="200" placeholder="Aplikacija, ki …"></textarea>
    <button class="btn" id="send">ODDAJ</button>
    <div class="label acc" id="ok">90 SEKUND. NE RAZMIŠLJAJ PREVEČ.</div>
    <div id="mine"></div>
  </div>`);
  const drawMine = async () => {
    const mine = (await S.api.ideas(S.code)).filter((i) => i.author === uid() && i.kind === 'slot');
    $('#mine').innerHTML = mineList('TVOJE SLOT IDEJE', mine.slice().reverse().map((i) => ({ body: i.body, ctx: `VRTLJAJ ${i.meta?.round || '?'} · ${esc(i.meta?.sceneLabel || '')} · ${esc(i.meta?.twist || '')}` })));
  };
  $('#send').onclick = async () => {
    const body = $('#sb').value.trim();
    if (body.length < 3) return;
    $('#send').disabled = true;
    await S.api.addIdea(S.code, body, s.problemId, 'slot', null, { ...s, round }).catch((e) => alert(e.message));
    $('#sb').value = '';
    $('#send').disabled = false;
    buzz();
    flash($('#ok'), '✓ ODDANO. ČE IMAŠ ŠE ENO, DAJ.');
    drawMine();
  };
  drawMine();
}

// ------------------------------------------------------------ 5 shark tank
function shark() {
  let invest = { ...(S.me?.invest || {}) };
  let list = [];
  let saveT = null;
  html(`<div class="phone">
    ${header()}
    <div class="between" style="align-items:flex-end">
      <div><h1>Shark Tank</h1><div class="muted" style="font-size:15px;margin-top:4px">Imaš ${INVEST_TOTAL} €. Vloži v ideje, ki bi jih res uporabljal.</div></div>
      <div class="left-box"><span class="label acc" style="font-size:11px">OSTANE</span><b id="left"></b></div>
    </div>
    <div class="list" id="rows" style="gap:6px"></div>
    <div class="foot bottom">SVOJIH IDEJ NE MOREŠ. KAMOR VLOŽIŠ, TJA TE VLEČE PRI UJEMANJU.</div>
  </div>`);
  const used = () => Object.values(invest).reduce((a, b) => a + b, 0);
  const draw = () => {
    $('#left').textContent = (INVEST_TOTAL - used()) + ' €';
    $('#rows').innerHTML = list.length ? list.map((i) => {
      const v = invest[i.id] || 0;
      const ctx = i.kind === 'flip' ? `IZ GROZOTE: <s>${esc(short(i.meta?.worst || '', 50))}</s>`
        : i.kind === 'slot' ? `SLOT: ${esc(short(i.meta?.problem || '', 34))} · ${esc(i.meta?.sceneLabel || '')} · ${esc(i.meta?.twist || '')}` : 'IDEJA';
      return `<div class="inv ${v ? 'on' : ''}"><div class="t"><div>${esc(i.body)}</div><div class="pick-ctx">${ctx}</div></div>
        <div class="ctl"><button data-id="${i.id}" data-d="${INVEST_STEP}" aria-label="Vloži več">+</button><div class="v">${v ? v + ' €' : '–'}</div><button data-id="${i.id}" data-d="-${INVEST_STEP}" aria-label="Vloži manj">−</button></div></div>`;
    }).join('') : '<div class="muted">Ni še idej.</div>';
  };
  $('#rows').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = +b.dataset.d, id = b.dataset.id;
    const v = (invest[id] || 0) + d;
    if (v < 0 || used() + d > INVEST_TOTAL) return;
    if (v) invest[id] = v; else delete invest[id];
    buzz(10);
    draw();
    clearTimeout(saveT);
    saveT = setTimeout(() => { S.api.saveMe(S.code, { invest }); S.me = { ...S.me, invest }; }, 500);
  };
  const scr = {
    every: 6000,
    async refresh() {
      const all = await S.api.ideas(S.code);
      const fresh = all.filter((i) => i.kind !== 'worst' && i.author !== uid());
      // stabilen vrstni red za vsakega dijaka, da vsi ne vidijo istih idej na vrhu
      fresh.sort((a, b) => hashIdx(uid() + a.id, 1e6) - hashIdx(uid() + b.id, 1e6));
      if (fresh.map((i) => i.id).join() !== list.map((i) => i.id).join()) { list = fresh; draw(); }
    },
  };
  draw();
  return scr;
}

// ------------------------------------------------------------ 6 vibe
function vibe() {
  const q = QUESTIONS[S.room.step];
  if (!q) return lobby();
  let picked = (S.me?.answers || {})[q.id];
  const draw = (timedOut) => {
    $('#opts').innerHTML = q.o.map((t, i) => `<button class="opt ${picked === i ? 'on' : ''}" data-i="${i}" ${timedOut ? 'disabled' : ''}><span class="k">${'ABCD'[i]}</span><span class="t">${esc(t)}</span></button>`).join('');
    $('#st').textContent = timedOut
      ? (picked == null ? 'ČAS JE POTEKEL. POGLEJ PROJEKTOR.' : `ZAKLENJENO: ${'ABCD'[picked]}. POGLEJ PROJEKTOR.`)
      : (picked == null ? 'IZBERI ENO. LAHKO SE PREMISLIŠ DO KONCA ČASA.' : `IZBRANO: ${'ABCD'[picked]}. LAHKO SE ŠE PREMISLIŠ.`);
  };
  html(`<div class="phone">
    ${header(`${S.room.step + 1} / ${QUESTIONS.length}`)}
    <div class="label orange">${esc(q.tag)}</div>
    <h2 class="qtitle">${esc(q.q)}</h2>
    <div class="list" id="opts" style="gap:10px"></div>
    <div class="bottom" style="border-top:1px solid var(--line);padding-top:14px;gap:6px">
      <div class="label" id="st"></div>
      <div class="muted" style="font-size:14px">Odgovor je anonimen. Razred vidi samo skupni izid.</div>
    </div>
  </div>`);
  const expired = () => S.room.ends_at && new Date(S.room.ends_at) <= Date.now();
  draw(expired());
  $('#opts').onclick = async (e) => {
    const b = e.target.closest('.opt');
    if (!b || b.disabled) return;
    picked = +b.dataset.i;
    buzz(25);
    draw(false);
    const answers = { ...(S.me?.answers || {}), [q.id]: picked };
    S.me = { ...S.me, answers };
    await S.api.saveMe(S.code, { answers });
  };
  return { timeout: () => draw(true) };
}

function forging() {
  html(`<div class="phone"><div class="center">
    <div class="label">7 / 8 · KOVANJE</div>
    <div class="cond pulse acc" style="font-size:64px;font-weight:800;line-height:1">KUJEMO<br>SKUPINE</div>
    <div class="muted" style="font-size:18px">Scene, problemi, tvoje investicije in vibe. Brez vlog. Skupaj gredo ljudje, ki jih zanimajo iste stvari.</div>
  </div></div>`);
}
function noGroup() {
  html(`<div class="phone"><div class="center">
    <div class="cond" style="font-size:48px;font-weight:800;line-height:1">NISI V SKUPINI</div>
    <div class="muted" style="font-size:18px">Pridružil si se po kovanju. Dvigni roko, Mojster te bo dodal.</div>
  </div></div>`);
}

// ------------------------------------------------------------ 7 skupina
async function loadGroup(kind) {
  const [groups, items, votes] = await Promise.all([S.api.groups(S.code), S.api.items(S.code), S.api.itemVotes(S.code)]);
  const no = S.me?.group_no;
  const g = groups.find((x) => x.no === no) || null;
  const mine = items.filter((i) => i.group_no === no && i.kind === kind);
  const myVotes = new Set(votes.filter((v) => v.voter === uid() && mine.some((i) => i.id === v.item_id)).map((v) => v.item_id));
  return { g, items: mine.map((i) => ({ ...i, votes: votes.filter((v) => v.item_id === i.id).length })), myVotes };
}

function groupVote(kind) {
  const card = CARDS.find((c) => c.id === kind);
  const cfg = kind === 'idea'
    ? { sub: '', limit: 3, title: 'Katero idejo boste gradili?', help: 'Na vrhu so ideje, v katere ste največ vložili. Dodajte svoje in glasujte.', ph: 'Dodaj idejo …', max: 200, top: 'chips' }
    : kind === 'name'
      ? { sub: '', limit: 2, title: 'Kako se boste imenovali?', help: 'Ime ekipe ali aplikacije. Butasto je dovoljeno.', ph: 'Predlagaj ime …', max: 30, top: 'seed', names: true }
      : { sub: `KARTICA ${S.room.step + 1} / 4`, limit: 1, title: card.q, help: 'Vsak napiše svoj odgovor. Glasuj za najboljšega.', ph: card.hint, max: 160, top: 'seed', tag: card.tag };
  html(`<div class="phone">
    ${header(cfg.sub)}
    ${cfg.top === 'chips'
      ? `<div class="box" style="padding:12px;display:flex;flex-direction:column;gap:8px"><div class="between"><div class="label acc">ANONIMNA SKUPINA</div><div class="label" id="sz"></div></div><div class="chips" id="chips"></div></div>`
      : `<div class="seedbox"><div class="label acc">VAŠE SEME</div><div style="font-size:16px;line-height:1.3;font-weight:500" id="seed">…</div></div>`}
    <div>${cfg.tag ? `<div class="label orange" style="margin-bottom:4px">${cfg.tag}</div>` : ''}<h1 style="font-size:${cfg.tag ? 28 : 32}px">${esc(cfg.title)}</h1><div class="muted" style="font-size:15px;margin-top:4px">${cfg.help}</div></div>
    <div class="row">
      <label class="sr" for="gi">Predlog</label>
      <input id="gi" class="field grow" style="height:48px" maxlength="${cfg.max}" placeholder="${esc(cfg.ph)}">
      <button class="btn small" id="send">VRZI</button>
    </div>
    <div class="between" style="border-top:1px solid var(--line);padding-top:10px"><div class="label" id="cnt"></div><div class="label acc" id="left"></div></div>
    <div class="${cfg.names ? 'names' : 'list'}" id="list"></div>
    <div class="foot bottom">NA PROJEKTORJU SE VIDI SAMO, KOLIKO STE NAPISALI.</div>
  </div>`);
  const send = async () => {
    let body = $('#gi').value.trim();
    if (!body) return;
    if (kind === 'name') body = body.toUpperCase();
    $('#send').disabled = true;
    try { await S.api.addItem(S.code, S.me.group_no, kind, body); $('#gi').value = ''; buzz(); } catch (e) { alert(e.message); }
    $('#send').disabled = false;
    scr.refresh();
  };
  $('#send').onclick = send;
  $('#gi').onkeydown = (e) => { if (e.key === 'Enter') send(); };
  const scr = {
    every: 2500,
    async refresh() {
      const { g, items, myVotes } = await loadGroup(kind);
      if ($('#sz') && g) $('#sz').textContent = `${g.members.length} ČLANI`;
      if ($('#chips') && g) $('#chips').innerHTML = (g.info?.chips || []).map((c) => `<div class="chip">${esc(c)}</div>`).join('') || '<div class="chip">NAKLJUČNA SREČA</div>';
      if ($('#seed') && g) $('#seed').textContent = g.seed || '…';
      const left = cfg.limit - myVotes.size;
      $('#cnt').textContent = `${items.length} ${kind === 'name' ? 'PREDLOGOV' : kind === 'idea' ? 'IDEJ' : 'ODGOVOROV'}`;
      $('#left').textContent = `ŠE ${left} / ${cfg.limit}`;
      const sorted = items.slice().sort((a, b) => b.votes - a.votes || a.created_at.localeCompare(b.created_at));
      if (cfg.names) {
        $('#list').innerHTML = sorted.length ? sorted.map((i) => {
          const on = myVotes.has(i.id);
          return `<button class="${on ? 'on' : ''}" data-id="${i.id}" ${!on && left <= 0 ? 'disabled' : ''}><span class="nm">${esc(i.body)}</span><span class="c">+${i.votes}</span></button>`;
        }).join('') : '<div class="muted">Prazno. Predlagaj prvo ime.</div>';
      } else {
        $('#list').innerHTML = sorted.length ? sorted.map((i) => {
          const on = myVotes.has(i.id);
          return `<div class="vote-row ${on ? 'on' : ''}"><div class="t">${esc(i.body)}</div><button data-id="${i.id}" ${!on && left <= 0 ? 'disabled' : ''} aria-label="Glasuj">+${i.votes}</button></div>`;
        }).join('') : '<div class="muted">Prazno. Napiši prvi odgovor.</div>';
      }
      $('#list').onclick = async (e) => {
        const b = e.target.closest('button[data-id]');
        if (!b || b.disabled) return;
        b.disabled = true;
        buzz(20);
        const item = items.find((i) => i.id === b.dataset.id);
        if (myVotes.has(item.id)) await S.api.unvoteItem(S.code, item.id);
        else await S.api.voteItem(S.code, item);
        scr.refresh();
      };
    },
  };
  return scr;
}

// ------------------------------------------------------------ 8 razkritje
function revealScreen() {
  if (!isRevealed()) {
    html(`<div class="phone"><div class="center">
      <div class="label">8 / 8 · RAZKRITJE</div>
      <div class="cond pulse acc" style="font-size:64px;font-weight:800;line-height:1">GLEJ<br>PROJEKTOR</div>
      <div class="muted" style="font-size:18px">Številke se razkrivajo ena za drugo. Tvoja pride.</div>
    </div></div>`);
    return;
  }
  document.body.classList.add('reveal-phone');
  buzz([200, 100, 200, 100, 400]);
  return {
    every: 6000,
    async refresh() {
      const groups = await S.api.groups(S.code);
      const g = groups.find((x) => x.no === S.me.group_no) || { no: S.me.group_no, members: [] };
      const others = Math.max(0, (g.members?.length || 3) - 1);
      const find = others === 1 ? 'še eno zeleno številko' : others === 2 ? 'še dve zeleni številki' : 'še tri zelene številke';
      const cv = g.canvas || {};
      html(`<div class="phone" style="background:var(--acc);color:var(--bg)">
        <div class="between"><span class="label" style="color:var(--bg)">8 / 8 · RAZKRITJE</span><span class="label" style="color:var(--bg)">${g.members?.length || ''} ČLANI</span></div>
        <div class="center" style="gap:6px;flex:0">
          <div class="label" style="letter-spacing:.12em;color:var(--bg)">TVOJA SKUPINA</div>
          <div class="big-num">${g.no}</div>
          <div class="cond" style="font-size:40px;font-weight:800;line-height:1">${esc(g.name || 'SKUPINA ' + g.no)}</div>
        </div>
        <p style="margin:0;text-align:center;font-size:18px;line-height:1.35;font-weight:500">Dvigni telefon nad glavo. Poišči ${find} ${g.no}.</p>
        <div style="background:var(--bg);color:var(--text);padding:14px;display:flex;flex-direction:column;gap:8px">
          <div class="label acc" style="font-size:11px">VAŠE SEME</div>
          <div style="font-size:17px;line-height:1.3">${esc(g.seed || 'Seme izberete skupaj.')}</div>
          ${CARDS.filter((c) => cv[c.id]).map((c) => `<div><span class="label" style="font-size:10px">${c.tag}</span><div style="font-size:15px;line-height:1.3">${esc(cv[c.id])}</div></div>`).join('')}
          ${g.ambition != null ? `<div class="label" style="font-size:11px;margin-top:4px">STOPNJA (VIDITE SAMO VI): ${AMBITION_LABEL[g.ambition] || ''}</div>` : ''}
        </div>
      </div>`);
    },
  };
}

boot();
