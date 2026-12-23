// Telefon (kontroler)
import { createApi } from './api.js?v=11';
import {
  SCENES, PROMPTS, IDEA_CARDS, DECK_SIZE, hateDeck, asProblem, afterKo, QUESTIONS, CARDS, DURATION, AMBITION_LABEL, TITLE_YEAR, TAGLINE,
  INVEST_TOTAL, INVEST_STEP, LEVEL_NAME, LEVEL_COLORS, LEVEL_INK, season, esc, short, fmtTime, levelIndex, hashIdx,
} from './content.js?v=11';

const app = document.getElementById('app');
const S = {
  api: null,
  code: (new URLSearchParams(location.search).get('r') || localStorage.getItem('ss27-room') || '').toUpperCase(),
  room: null, me: null, screenKey: '', screen: null, poll: null,
  stop: null, hand: null,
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
  if (r.phase === 'worst') return [DURATION.worst_write, DURATION.worst_vote, 60][r.step] || 60;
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
      <div class="label acc">PRAVILA</div>
      <div class="r"><span class="label">01</span><span>Vse je anonimno. Brez imena, brez vzdevka.</span></div>
      <div class="r"><span class="label">02</span><span>Butaste ideje so dovoljene. Celo zaželene.</span></div>
      <div class="r"><span class="label">03</span><span>Na koncu dobiš številko in poiščeš svojo ekipo.</span></div>
    </div>
    <div class="bottom">
      <button class="btn" id="go" style="height:64px;font-size:26px">VSTOPI</button>
      <div class="foot" style="text-align:center">TO STRAN PUSTI ODPRTO DO KONCA.</div>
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
  try { S.me = await S.api.join(code); } catch (e) {
    if (e.message === 'BANNED') return kicked();
    if (e.message === 'LOCKED') return joinScreen('Soba je zaklenjena. Dvigni roko, Mojster jo odklene.');
    return joinScreen('Vstop ni uspel. Poskusi še enkrat.');
  }
  buzz();
  S.stop?.();
  S.stop = S.api.watchRoom(code, async (room) => {
    S.room = room;
    S.me = await S.api.me(code);
    if (room && !S.me) return kicked();
    route();
  });
}

function kicked() {
  setTimeout(() => { S.stop?.(); S.stop = null; }, 0);
  clearInterval(S.poll);
  S.poll = null; S.screen = null; S.screenKey = 'kicked';
  localStorage.removeItem('ss27-room');
  document.body.classList.remove('reveal-phone');
  html(`<div class="phone"><div class="center">
    <div class="cond" style="font-size:52px;line-height:1">KONEC IGRE ZATE</div>
    <div style="font-size:18px;max-width:320px;line-height:1.4">Mojster je ta telefon odstranil iz sobe. Tvoji zapisi so izbrisani. Če je pomota, pojdi do njega.</div>
  </div></div>`);
}

// ------------------------------------------------------------ router
const SCREENS = () => ({
  lobby, scenes, hate, pains, worst, shark, vibe, match: forging,
  g_prob: () => groupVote('problem'), g_seed: () => groupVote('idea'), g_canvas: () => groupVote(CARDS[S.room.step]?.id || 'who'), g_name: () => groupVote('name'),
});
function route() {
  const r = S.room;
  if (!r) return joinScreen('Ta soba ne obstaja več.');
  let key = r.phase + ':' + r.step;
  if (r.phase === 'reveal' || r.phase === 'done') key = 'reveal:' + (isRevealed() ? 'y' : 'n');
  if (['g_prob', 'g_seed', 'g_canvas', 'g_name'].includes(r.phase) && !S.me?.group_no) key = 'nogroup';
  if (key === S.screenKey) return;
  S.screenKey = key;
  clearInterval(S.poll);
  S.poll = null;
  document.body.classList.remove('reveal-phone');
  document.body.style.setProperty('--acc', LEVEL_COLORS[levelIndex(r.phase)]);
  document.body.style.setProperty('--acc-ink', LEVEL_INK[levelIndex(r.phase)]);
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
    <div class="cond pulse acc" style="font-size:50px;font-weight:800;line-height:1">${title}</div>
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
    <div class="foot">TELEFON JE TVOJ KONTROLER. GLEJ PROJEKTOR.</div>
  </div>`);
}

// ------------------------------------------------------------ 1 scene
function scenes() {
  let mine = [...(S.me?.scenes || [])];
  html(`<div class="phone">
    ${header()}
    <div><h1>Kaj te zanima?</h1><div class="muted" style="font-size:15px;margin-top:4px">Izberi vsaj tri. Lahko več. Tudi stvari, ki niso »resne«.</div></div>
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

// ------------------------------------------------------------ 2 te jezi?
function hate() {
  const deck = hateDeck(S.me?.scenes || [], uid());
  let ans = { ...(S.me?.answers?.hate || {}) };
  let chain = Promise.resolve();
  html(`<div class="phone">
    ${header()}
    <div class="between"><h1>Te jezi, ko …</h1><div class="label" id="pos"></div></div>
    <div id="deck" class="swipe"></div>
    <div class="foot bottom">ODGOVORI SO ANONIMNI. POVLEČEŠ LAHKO TUDI LEVO IN DESNO.</div>
  </div>`);
  const answer = (v) => {
    const c = deck.find((d) => !(d.id in ans));
    if (!c) return;
    ans = { ...ans, [c.id]: v };
    buzz(v ? 30 : 12);
    const answers = { ...(S.me?.answers || {}), hate: ans };
    S.me = { ...S.me, answers };
    chain = chain.then(() => S.api.saveMe(S.code, { answers })).catch(() => {});
    draw();
  };
  const draw = () => {
    const left = deck.filter((d) => !(d.id in ans));
    const n = deck.length - left.length;
    $('#pos').textContent = `${Math.min(n + 1, deck.length)} / ${deck.length}`;
    if (!left.length) {
      const yes = deck.filter((d) => ans[d.id]).length;
      $('#pos').textContent = '';
      $('#deck').innerHTML = `<div class="box card" style="min-height:220px;text-align:center"><div class="cond" style="font-size:64px;line-height:1">${yes} / ${deck.length}</div>
        <div class="txt">${yes <= 3 ? 'Zelo miren človek. Sumljivo.' : yes <= 9 ? 'Zdrava količina jeze.' : 'Iz tega bo še startup.'}</div><div class="muted">Glej projektor.</div></div>`;
      return;
    }
    $('#deck').innerHTML = `<div class="box card hatecard"><div class="cond">${esc(afterKo(left[0].body))}</div></div>
      <div class="two" style="margin-top:16px"><button class="btn dark" id="no">NITI NE</button><button class="btn" id="yes">JA, JEZI</button></div>`;
    $('#no').onclick = () => answer(0);
    $('#yes').onclick = () => answer(1);
  };
  let x0 = null;
  $('#deck').addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  $('#deck').addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 70) answer(dx > 0 ? 1 : 0);
  });
  draw();
}

// ------------------------------------------------------------ 3 tvoj problem
// En nedokončan stavek, spodaj »tudi mene«.
function pains() {
  html(`<div class="phone">
    ${header()}
    <h1>Jezi me, ko …</h1>
    <label class="sr" for="pb">Dokončaj stavek: jezi me, ko</label>
    <textarea id="pb" class="field" maxlength="200" placeholder="… nihče ne ve, kdaj je naslednji test."></textarea>
    <button class="btn" id="send">VRZI NA ZID</button>
    <div class="label acc" id="ok"></div>
    <details class="help"><summary>Nič ne pride na misel?</summary>
      ${PROMPTS.map((p, i) => `<div class="think-row"><span class="think-n">${i + 1}</span><span>${esc(p.q)}</span></div>`).join('')}
    </details>
    <div id="mine"></div>
    <div class="between" style="margin-top:10px"><div class="label">JEZI TUDI TEBE?</div><div class="label" id="pos"></div></div>
    <div id="deck"></div>
    <div class="foot">EN PROBLEM JE DOVOLJ. KOGAR JEZI ISTO, BO VERJETNEJE V ISTI EKIPI.</div>
  </div>`);
  $('#send').onclick = async () => {
    const body = asProblem($('#pb').value).slice(0, 220);
    if (body.length < 6) return;
    $('#send').disabled = true;
    try {
      await S.api.addProblem(S.code, 'pain', body);
      $('#pb').value = '';
      buzz();
      flash($('#ok'), '✓ NA ZIDU. IMAŠ ŠE ENEGA?');
    } catch (e) { alert(e.message); }
    $('#send').disabled = false;
    cardId = null;
    scr.refresh();
  };
  let cardId = null;
  const scr = {
    async refresh() {
      const [list, votes] = await Promise.all([S.api.problems(S.code), S.api.problemVotes(S.code)]);
      const mineVotes = new Set(votes.filter((v) => v.voter === uid()).map((v) => v.problem_id));
      const sk = skipped();
      const mine = list.filter((p) => p.author === uid());
      $('#mine').innerHTML = mineList('TVOJI PROBLEMI', mine.map((p) => ({ body: 'Jezi me, ko ' + p.body.replace(/^Ko\s+/, '') })));
      const others = list.filter((p) => p.author !== uid());
      const deck = others.filter((p) => !mineVotes.has(p.id) && !sk.has(p.id));
      $('#pos').textContent = others.length ? `${others.length - deck.length} / ${others.length}` : '';
      const top = deck[0];
      if (cardId === (top?.id || 'none')) return;
      cardId = top?.id || 'none';
      if (!top) {
        $('#deck').innerHTML = `<div class="box card"><div class="txt muted">${others.length ? 'Videl si vse. Ko sošolci napišejo nove, se pokažejo tukaj.' : 'Ko sošolci kaj napišejo, se pokaže tukaj.'}</div></div>`;
        return;
      }
      $('#deck').innerHTML = `<div class="box card"><div class="txt">${esc(afterKo(top.body))}</div></div>
        <div class="two" style="margin-top:10px"><button class="btn dark" id="skip">NE</button><button class="btn" id="like">TUDI MENE</button></div>`;
      $('#skip').onclick = () => { addSkip(top.id); cardId = null; scr.refresh(); };
      $('#like').onclick = async () => { buzz(30); await S.api.voteProblem(S.code, top.id); cardId = null; scr.refresh(); };
    },
  };
  return scr;
}

// ------------------------------------------------------------ 4 najslabša ideja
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
      <div class="label">PROBLEM ZATE</div>
      <div class="quote">${esc(p?.body || 'Izberi katerikoli problem z zidu.')}</div>
      <h1 style="font-size:30px">Izmisli si najslabšo aplikacijo za ta problem.</h1>
      <div class="muted" style="font-size:15px">Neuporabna, nadležna, živčna. Bolj butasta, boljša.</div>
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
      await S.api.addIdea(S.code, body, p?.id?.startsWith('b-') ? null : p?.id, 'worst', null, { problem: p?.body || '' }).catch((e) => alert(e.message));
      $('#wb').value = '';
      $('#send').disabled = false;
      buzz();
      flash($('#ok'), '✓ ODDANO. ŠE ENO?');
      drawMine();
    };
    drawMine();
    return;
  }
  if (r.step === 1) {
    html(`<div class="phone">
      ${header('GLASUJ')}
      <h1>Katera je najslabša?</h1>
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
  return waitScreen('GLEJ<br>PROJEKTOR', 'Na odru so najslabše ideje razreda.');
}

// ------------------------------------------------------------ 5 vibe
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
    <div class="label">6 / 8 · KOVANJE</div>
    <div class="cond pulse acc" style="font-size:64px;font-weight:800;line-height:1">KUJEMO<br>EKIPE</div>
    <div class="muted" style="font-size:18px">Skupaj pridejo ljudje, ki jih zanimajo iste stvari. Brez vlog.</div>
  </div></div>`);
}
function noGroup() {
  html(`<div class="phone"><div class="center">
    <div class="cond" style="font-size:48px;font-weight:800;line-height:1">NISI V EKIPI</div>
    <div class="muted" style="font-size:18px">Ekipe so bile skovane pred tvojim prihodom. Dvigni roko, Mojster te doda.</div>
  </div></div>`);
}

// ------------------------------------------------------------ 6 ekipa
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
  const cfg = kind === 'problem'
    ? { sub: '', limit: 1, title: 'Kateri problem boste rešili?', help: 'To vas jezi skupaj. Glasuj za enega ali dodaj svojega.', ph: 'Jezi nas, ko …', max: 150, top: 'chips' }
    : kind === 'idea'
    ? { sub: '', limit: 2, title: 'Kaj boste naredili?', help: 'Tapni karto za novo. Vrzi kombinacijo ali napiši svojo idejo.', ph: 'Ali napiši svojo …', max: 160, top: 'problem', cards: true }
    : kind === 'name'
      ? { sub: '', limit: 2, title: 'Kako vam bo ime?', help: 'Ime ekipe ali aplikacije. Butasto je dovoljeno.', ph: 'Predlagaj ime …', max: 30, top: 'seed', names: true }
      : { sub: `KARTICA ${S.room.step + 1} / 4`, limit: 1, title: card.q, help: 'Vsak napiše svoj odgovor. Glasuj za najboljšega.', ph: card.hint, max: 160, top: 'seed', tag: card.tag };
  html(`<div class="phone">
    ${header(cfg.sub)}
    ${cfg.top === 'chips'
      ? `<div class="box" style="padding:12px;display:flex;flex-direction:column;gap:8px"><div class="between"><div class="label acc">ANONIMNA EKIPA</div><div class="label" id="sz"></div></div><div class="chips" id="chips"></div></div>`
      : `<div class="seedbox"><div class="label acc">${cfg.top === 'problem' ? 'VAŠ PROBLEM' : 'VAŠA IDEJA'}</div><div style="font-size:16px;line-height:1.3;font-weight:500" id="seed">…</div></div>`}
    <div>${cfg.tag ? `<div class="label orange" style="margin-bottom:4px">${cfg.tag}</div>` : ''}<h1 style="font-size:${cfg.tag ? 28 : 32}px">${esc(cfg.title)}</h1><div class="muted" style="font-size:15px;margin-top:4px">${cfg.help}</div></div>
    ${cfg.cards ? '<div class="deal" id="deal"></div><button class="btn" id="combo">VRZI KOMBINACIJO</button>' : ''}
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
    if (kind === 'problem') body = asProblem(body.replace(/^jezi nas,?\s*/i, '')).slice(0, 160);
    if (!body) return;
    $('#send').disabled = true;
    try { await S.api.addItem(S.code, S.me.group_no, kind, body); $('#gi').value = ''; buzz(); } catch (e) { alert(e.message); }
    $('#send').disabled = false;
    scr.refresh();
  };
  $('#send').onclick = send;
  $('#gi').onkeydown = (e) => { if (e.key === 'Enter') send(); };
  if (cfg.cards) {
    const draw1 = (i) => { const o = IDEA_CARDS[i].o; let v; do { v = o[Math.floor(Math.random() * o.length)]; } while (v === S.hand?.[i]); return v; };
    S.hand = S.hand || IDEA_CARDS.map((_, i) => draw1(i));
    const drawHand = () => { $('#deal').innerHTML = IDEA_CARDS.map((c, i) => `<button data-i="${i}" aria-label="Zamenjaj karto ${c.tag}"><span class="label">${c.tag}</span><span class="cond">${esc(S.hand[i])}</span><span class="re">↻</span></button>`).join(''); };
    drawHand();
    $('#deal').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      S.hand[+b.dataset.i] = draw1(+b.dataset.i);
      buzz(15);
      drawHand();
      $('#deal').children[+b.dataset.i].classList.add('dealt');
      $('#combo').disabled = false;
    };
    $('#combo').onclick = async () => {
      $('#combo').disabled = true; // ista kombinacija gre lahko samo enkrat
      try { await S.api.addItem(S.code, S.me.group_no, 'idea', `${S.hand[0]} ${S.hand[1]}, ${S.hand[2]}`); buzz(); } catch (e) { alert(e.message); }
      scr.refresh();
    };
  }
  const scr = {
    every: 2500,
    async refresh() {
      const { g, items, myVotes } = await loadGroup(kind);
      if ($('#sz') && g) $('#sz').textContent = `${plSl(g.members.length,'ČLAN','ČLANA','ČLANI','ČLANOV')}`;
      if ($('#chips') && g) $('#chips').innerHTML = (g.info?.chips || []).map((c) => `<div class="chip">${esc(c)}</div>`).join('') || '<div class="chip">NAKLJUČNA SREČA</div>';
      if ($('#seed') && g) $('#seed').textContent = (cfg.top === 'problem' ? g.canvas?.problem : g.seed || g.canvas?.problem) || '…';
      const left = cfg.limit - myVotes.size;
      $('#cnt').textContent = (kind === 'name' ? plSl(items.length,'PREDLOG','PREDLOGA','PREDLOGI','PREDLOGOV') : kind === 'problem' ? plSl(items.length,'PROBLEM','PROBLEMA','PROBLEMI','PROBLEMOV') : kind === 'idea' ? plSl(items.length,'IDEJA','IDEJI','IDEJE','IDEJ') : plSl(items.length,'ODGOVOR','ODGOVORA','ODGOVORI','ODGOVOROV'));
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

// ------------------------------------------------------------ 7 shark tank
function shark() {
  const market = () => S.room.data?.market || [];
  let invest = Object.fromEntries(Object.entries(S.me?.invest || {}).filter(([k]) => market().some((m) => m.k === k)));
  let own = null, last = '', saveT = null;
  html(`<div class="phone">
    ${header()}
    <div class="between" style="align-items:flex-end">
      <div><h1>Shark Tank</h1><div class="muted" style="font-size:15px;margin-top:4px">Imaš ${INVEST_TOTAL} €. Vloži tja, kjer se ti zdi ideja res uporabna.</div></div>
      <div class="left-box"><span class="label acc" style="font-size:11px">OSTANE</span><b id="left"></b></div>
    </div>
    <div class="list" id="rows"></div>
    <div class="foot bottom">VAŠEGA STARTUPA NI NA SEZNAMU. LEP POSKUS.</div>
  </div>`);
  const used = () => Object.values(invest).reduce((a, b) => a + b, 0);
  const draw = () => {
    $('#left').textContent = (INVEST_TOTAL - used()) + ' €';
    // vsak telefon ima svoj vrstni red, da niso vedno iste ekipe na vrhu
    const list = market().filter((m) => m.k !== own).sort((a, b) => hashIdx(uid() + a.k, 1e6) - hashIdx(uid() + b.k, 1e6));
    $('#rows').innerHTML = list.map((m) => {
      const v = invest[m.k] || 0;
      return `<div class="inv ${v ? 'on' : ''}"><div class="t"><div class="cond" style="font-size:20px;line-height:1.05">${esc(m.name)}</div><div>${esc(m.idea)}</div>${m.problem && m.problem !== m.idea ? `<div class="pick-ctx" style="text-transform:none">Jezi jih, ko ${esc(m.problem.replace(/^Ko\s+/, ''))}</div>` : ''}</div>
        <div class="ctl"><button data-id="${m.k}" data-d="${INVEST_STEP}" aria-label="Vloži več">+</button><div class="v">${v ? v + ' €' : '–'}</div><button data-id="${m.k}" data-d="-${INVEST_STEP}" aria-label="Vloži manj">−</button></div></div>`;
    }).join('') || '<div class="muted">Trg je prazen.</div>';
  };
  $('#rows').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || (S.room.ends_at && new Date(S.room.ends_at) < Date.now() - 1500)) return;
    const d = +b.dataset.d, id = b.dataset.id;
    const v = (invest[id] || 0) + d;
    if (v < 0 || used() + d > INVEST_TOTAL) return;
    if (v) invest[id] = v; else delete invest[id];
    buzz(10);
    draw();
    clearTimeout(saveT);
    saveT = setTimeout(() => { S.api.saveMe(S.code, { invest }).catch(() => {}); S.me = { ...S.me, invest }; }, 400);
  };
  return {
    every: 5000,
    async refresh() {
      const g = (await S.api.groups(S.code)).find((x) => x.no === S.me?.group_no);
      own = g?.info?.mk || null;
      if (own) delete invest[own];
      const key = JSON.stringify([own, market()]);
      if (key !== last) { last = key; draw(); }
    },
  };
}

// ------------------------------------------------------------ 8 razkritje
function revealScreen() {
  if (!isRevealed()) {
    html(`<div class="phone"><div class="center">
      <div class="label">8 / 8 · RAZKRITJE</div>
      <div class="cond pulse acc" style="font-size:50px;font-weight:800;line-height:1">GLEJ<br>PROJEKTOR</div>
      <div class="muted" style="font-size:18px">Številke prihajajo po vrsti. Tvoja tudi.</div>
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
        <div class="between"><span class="label" style="color:var(--bg)">8 / 8 · RAZKRITJE</span><span class="label" style="color:var(--bg)">${g.members?.length ? plSl(g.members.length,'ČLAN','ČLANA','ČLANI','ČLANOV') : ''}</span></div>
        <div class="center" style="gap:6px;flex:0">
          <div class="label" style="letter-spacing:.12em;color:var(--bg)">TVOJA EKIPA</div>
          <div class="big-num">${g.no}</div>
          <div class="cond" style="font-size:40px;font-weight:800;line-height:1">${esc(g.name || 'EKIPA ' + g.no)}</div>
        </div>
        <p style="margin:0;text-align:center;font-size:18px;line-height:1.35;font-weight:500">Dvigni telefon nad glavo. Poišči ${find} ${g.no}.</p>
        <div style="--hot:1;background:var(--bg);color:var(--paper);padding:14px;display:flex;flex-direction:column;gap:8px">
          <div class="label acc" style="font-size:11px">VAŠA IDEJA</div>
          <div style="font-size:17px;line-height:1.3">${esc(g.seed || 'Idejo izberete skupaj.')}</div>
          ${cv.problem ? `<div><span class="label" style="font-size:10px">PROBLEM</span><div style="font-size:15px;line-height:1.3">${esc(cv.problem)}</div></div>` : ''}
          ${g.info?.money ? `<div><span class="label" style="font-size:10px">SHARK TANK</span><div style="font-size:15px">${g.info.money} €</div></div>` : ''}
          ${CARDS.filter((c) => cv[c.id]).map((c) => `<div><span class="label" style="font-size:10px">${c.tag}</span><div style="font-size:15px;line-height:1.3">${esc(cv[c.id])}</div></div>`).join('')}
          ${g.ambition != null ? `<div class="label" style="font-size:11px;margin-top:4px">NAČIN (VIDITE SAMO VI): ${AMBITION_LABEL[g.ambition] || ''}</div>` : ''}
        </div>
      </div>`);
    },
  };
}

boot();

function plSl(n,a,b,c,d){const m=n%100;return n+' '+(m===1?a:m===2?b:(m===3||m===4)?c:d);}
