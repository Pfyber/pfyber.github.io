// Telefon (kontroler)
import { createApi } from './api.js';
import { CATS, catById, GENRES, QUESTIONS, DURATION, AMBITION_LABEL, TITLE_YEAR, season, esc, short, fmtTime, phaseIndex } from './content.js';

const app = document.getElementById('app');
const S = {
  api: null,
  code: (new URLSearchParams(location.search).get('r') || localStorage.getItem('ss27-room') || '').toUpperCase(),
  room: null,
  me: null,
  screenKey: '',
  screen: null,
  cat: 'sola',
  data: {},
  poll: null,
};
const skipKey = () => 'ss27-skip-' + S.code;
const skipped = () => new Set(JSON.parse(localStorage.getItem(skipKey()) || '[]'));
const addSkip = (id) => { const s = skipped(); s.add(id); localStorage.setItem(skipKey(), JSON.stringify([...s])); };

const $ = (sel) => app.querySelector(sel);
const html = (s) => { app.innerHTML = s; };
const buzz = (ms = 60) => { try { navigator.vibrate?.(ms); } catch {} };

function header(label) {
  return `<div class="head">
    <div class="between"><div class="label">${label}</div><div class="timer" id="tm"></div></div>
    <div class="timerbar"><div id="tb" style="width:0%"></div></div>
  </div>`;
}
function phaseLabel() {
  const r = S.room;
  const n = phaseIndex(r.phase);
  const names = { problems: 'ZID PROBLEMOV', ideas: 'TOVARNA IDEJ', quiz: `VPRAŠANJE ${r.step + 1} / ${QUESTIONS.length}`, bids: 'KAJ GRADIŠ', g_ideas: 'KORAK 1 · IDEJE', g_name: 'KORAK 2 · IME' };
  return `FAZA ${n} / 6 · ${names[r.phase] || ''}`;
}

// ------------------------------------------------------------ timer
setInterval(() => {
  const tm = document.getElementById('tm');
  const tb = document.getElementById('tb');
  if (!tm || !S.room?.ends_at) { if (tm) tm.textContent = ''; return; }
  const left = (new Date(S.room.ends_at) - Date.now()) / 1000;
  const total = (S.room.phase === 'quiz' ? DURATION.quiz : DURATION[S.room.phase]) || 60;
  tm.textContent = fmtTime(left);
  if (tb) tb.style.width = Math.max(0, Math.min(100, (left / total) * 100)) + '%';
  if (S.room.phase === 'quiz' && left <= 0 && S.screen?.timeout && !S.screen.timedOut) { S.screen.timedOut = true; S.screen.timeout(); }
}, 250);

// ------------------------------------------------------------ boot
async function boot() {
  try {
    S.api = await createApi();
  } catch (e) {
    html(`<div class="phone"><div class="wordmark">STARTUP SIMULATOR <span class="lime">${TITLE_YEAR}</span></div><p class="err">${esc(e.message)}</p><p class="muted">Preveri, ali je v Supabase vklopljena anonimna prijava.</p></div>`);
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
      <div class="wordmark">STARTUP SIMULATOR <span class="lime">${TITLE_YEAR}</span></div>
    </div>
    <div class="head"><label class="label" for="code">KODA SOBE</label>
      <input id="code" class="code-input" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(S.code)}"></div>
    ${error ? `<div class="err">${esc(error)}</div>` : ''}
    <div class="box rules">
      <div class="label lime">PRAVILA IGRE</div>
      <div class="r"><span class="label">01</span><span>Vse je anonimno. Brez imena, brez vzdevka.</span></div>
      <div class="r"><span class="label">02</span><span>Iskreni odgovori dajo boljšo skupino. Nihče jih ne vidi.</span></div>
      <div class="r"><span class="label">03</span><span>Svojo skupino izveš na koncu. Dobiš številko.</span></div>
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
function route() {
  const r = S.room;
  if (!r) return joinScreen('Soba je bila zaprta.');
  let key = r.phase;
  if (r.phase === 'quiz') key += ':' + r.step;
  if (r.phase === 'reveal' || r.phase === 'done') key = 'reveal:' + (isRevealed() ? 'y' : 'n');
  if (['g_ideas', 'g_name'].includes(r.phase) && !S.me?.group_no) key = 'nogroup';
  if (key !== S.screenKey) {
    S.screenKey = key;
    clearInterval(S.poll);
    S.poll = null;
    const screens = { lobby, problems, ideas, quiz, bids, match: forging, g_ideas: groupIdeas, g_name: groupName, nogroup: noGroup };
    const fn = key.startsWith('reveal') ? revealScreen : screens[key.split(':')[0]] || lobby;
    S.screen = fn() || {};
    if (S.screen.refresh) {
      S.screen.refresh();
      S.poll = setInterval(() => S.screen.refresh(), S.screen.every || 3000);
    }
    window.scrollTo(0, 0);
    if (key !== 'lobby') buzz(40);
  }
}
const isRevealed = () => S.room && S.me?.group_no && (S.room.phase === 'done' || S.me.group_no <= S.room.step);

// ------------------------------------------------------------ screens
function lobby() {
  html(`<div class="phone">
    <div class="head" style="border-bottom:1px solid var(--line);padding-bottom:16px;gap:4px">
      <div class="label">SOBA ${esc(S.code)}</div>
      <div class="wordmark">STARTUP SIMULATOR <span class="lime">${TITLE_YEAR}</span></div>
    </div>
    <div class="center">
      <div class="cond lime" style="font-size:72px;font-weight:800;line-height:1">SI NOTRI</div>
      <div class="muted" style="font-size:18px">Glej projektor. Mojster bo kmalu začel.</div>
      <div class="label pulse">ČAKAMO OSTALE</div>
    </div>
    <div class="foot">VSE JE ANONIMNO. TVOJ TELEFON JE SAMO KONTROLER.</div>
  </div>`);
}

function problems() {
  html(`<div class="phone">
    ${header(phaseLabel())}
    <h1>Kaj te jezi?</h1>
    <div class="cats" id="cats"></div>
    <label class="sr" for="pb">Tvoj problem</label>
    <textarea id="pb" class="field" maxlength="200"></textarea>
    <button class="btn ghost" id="send" style="height:48px;font-size:20px">VRZI NA ZID</button>
    <div class="between" style="border-top:1px solid var(--line);padding-top:12px">
      <div class="label">JEZI TUDI TEBE?</div><div class="label" id="pos"></div>
    </div>
    <div id="deck"></div>
    <div class="foot bottom" id="stats"></div>
  </div>`);
  const drawCats = () => {
    $('#cats').innerHTML = CATS.map((c) => {
      const on = S.cat === c.id;
      return `<button data-c="${c.id}" style="background:${on ? c.color : 'var(--panel)'};color:${on ? 'var(--bg)' : c.color};border-color:${on ? c.color : 'var(--line)'}">${c.label}</button>`;
    }).join('');
    $('#pb').placeholder = catById[S.cat].hint;
  };
  $('#cats').onclick = (e) => { const b = e.target.closest('button'); if (b) { S.cat = b.dataset.c; drawCats(); } };
  drawCats();
  $('#send').onclick = async () => {
    const body = $('#pb').value.trim();
    if (body.length < 3) return;
    $('#send').disabled = true;
    try { await S.api.addProblem(S.code, S.cat, body); $('#pb').value = ''; buzz(); } catch (e) { alert(e.message); }
    $('#send').disabled = false;
    scr.refresh();
  };
  const scr = {
    async refresh() {
      const [list, votes] = await Promise.all([S.api.problems(S.code), S.api.problemVotes(S.code)]);
      const mineVotes = new Set(votes.filter((v) => v.voter === S.api.uid).map((v) => v.problem_id));
      const sk = skipped();
      const mine = list.filter((p) => p.author === S.api.uid).length;
      const deck = list.filter((p) => p.author !== S.api.uid && !mineVotes.has(p.id) && !sk.has(p.id));
      const total = list.filter((p) => p.author !== S.api.uid).length;
      $('#pos').textContent = total ? `${total - deck.length} / ${total}` : '';
      $('#stats').innerHTML = `NAPISAL SI ${mine} · GLASOVAL SI ${mineVotes.size}<br>TVOJI GLASOVI POMAGAJO PRI UJEMANJU SKUPIN.`;
      const top = deck[0];
      if (S.data.cardId === top?.id) return;
      S.data.cardId = top?.id;
      if (!top) {
        $('#deck').innerHTML = `<div class="box card"><div class="label">PRAZNO</div><div class="txt muted">Ni novih problemov. Napiši svojega ali počakaj na sošolce.</div></div>`;
        return;
      }
      const c = catById[top.cat] || CATS[0];
      $('#deck').innerHTML = `<div class="box card"><div class="label" style="color:${c.color}">${c.label}</div><div class="txt">${esc(top.body)}</div></div>
        <div class="two" style="margin-top:8px"><button class="btn dark" id="skip">PRESKOČI</button><button class="btn" id="like">TUDI MENE</button></div>`;
      $('#skip').onclick = () => { addSkip(top.id); S.data.cardId = null; scr.refresh(); };
      $('#like').onclick = async () => { buzz(30); await S.api.voteProblem(S.code, top.id); S.data.cardId = null; scr.refresh(); };
    },
  };
  return scr;
}

function ideas() {
  html(`<div class="phone">
    ${header(phaseLabel())}
    <h1>Aplikacija, ki …</h1>
    <label class="sr" for="idea">Tvoja ideja</label>
    <textarea id="idea" class="field" maxlength="200" style="height:76px" placeholder="… te opomni, preden se hrana v hladilniku pokvari."></textarea>
    <div class="row">
      <label class="sr" for="prob">Problem, ki ga rešuje</label>
      <select id="prob" class="field grow" style="height:44px;padding:0 8px;font-family:var(--mono);font-size:12px"></select>
      <button class="btn ghost small" id="send">ODDAJ</button>
    </div>
    <div class="between" style="border-top:1px solid var(--line);padding-top:12px">
      <div class="label">KAJ BI GRADIL?</div><div class="label lime" id="left"></div>
    </div>
    <div class="dots" id="dots"></div>
    <div class="list" id="list"></div>
    <div class="foot bottom">GLASOVI SO ANONIMNI. IMAŠ 5 GLASOV.</div>
  </div>`);
  $('#send').onclick = async () => {
    const body = $('#idea').value.trim();
    if (body.length < 3) return;
    $('#send').disabled = true;
    try { await S.api.addIdea(S.code, body, $('#prob').value || null); $('#idea').value = ''; buzz(); } catch (e) { alert(e.message); }
    $('#send').disabled = false;
    scr.refresh();
  };
  let probIds = '';
  const scr = {
    async refresh() {
      const [probs, list, votes] = await Promise.all([S.api.problems(S.code), S.api.ideas(S.code), S.api.ideaVotes(S.code)]);
      const ids = probs.map((p) => p.id).join();
      if (ids !== probIds) {
        probIds = ids;
        const cur = $('#prob').value;
        $('#prob').innerHTML = `<option value="">REŠUJE: (izberi problem)</option>` + probs.slice().reverse().map((p) => `<option value="${p.id}">${esc(short(p.body, 48))}</option>`).join('');
        $('#prob').value = cur;
      }
      const mine = new Set(votes.filter((v) => v.voter === S.api.uid).map((v) => v.idea_id));
      const left = 5 - mine.size;
      $('#left').textContent = `ŠE ${left} / 5 GLASOV`;
      $('#dots').innerHTML = [0, 1, 2, 3, 4].map((k) => `<div class="${k < mine.size ? 'on' : ''}"></div>`).join('');
      const others = list.filter((i) => i.author !== S.api.uid);
      $('#list').innerHTML = others.length
        ? others.map((i) => `<button class="pick ${mine.has(i.id) ? 'on' : ''}" data-id="${i.id}" ${!mine.has(i.id) && left <= 0 ? 'disabled' : ''}><span class="bx"></span><span class="t">${esc(i.body)}</span></button>`).join('')
        : `<div class="muted">Še ni idej sošolcev. Napiši prvo.</div>`;
      $('#list').onclick = async (e) => {
        const b = e.target.closest('.pick');
        if (!b || b.disabled) return;
        buzz(20);
        b.disabled = true;
        if (mine.has(b.dataset.id)) await S.api.unvoteIdea(S.code, b.dataset.id);
        else await S.api.voteIdea(S.code, b.dataset.id);
        scr.refresh();
      };
    },
  };
  return scr;
}

function quiz() {
  const q = QUESTIONS[S.room.step];
  if (!q) return lobby();
  const ans = S.me?.answers || {};
  let picked = ans[q.id];
  const draw = (timedOut) => {
    $('#opts').innerHTML = q.o.map((t, i) => `<button class="opt ${picked === i ? 'on' : ''}" data-i="${i}" ${timedOut ? 'disabled' : ''}><span class="k">${'ABCD'[i]}</span><span class="t">${esc(t)}</span></button>`).join('');
    $('#st').textContent = timedOut
      ? (picked == null ? 'ČAS JE POTEKEL. POGLEJ PROJEKTOR.' : `ZAKLENJENO: ${'ABCD'[picked]}. POGLEJ PROJEKTOR.`)
      : (picked == null ? 'IZBERI ENO. LAHKO SE PREMISLIŠ DO KONCA ČASA.' : `IZBRANO: ${'ABCD'[picked]}. LAHKO SE ŠE PREMISLIŠ.`);
  };
  html(`<div class="phone">
    ${header(phaseLabel())}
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

function bids() {
  const bids = { ...(S.me?.bids || {}) };
  let sent = Object.keys(bids).length > 0;
  html(`<div class="phone">
    ${header(phaseLabel())}
    <div class="between" style="align-items:flex-end">
      <div><h1>Žanrska dražba</h1><div class="muted" style="font-size:15px;margin-top:4px">100 kovancev. Kam bi jih vložil?</div></div>
      <div class="left-box"><span class="label lime" style="font-size:11px">OSTANE</span><b id="left"></b></div>
    </div>
    <div class="list" id="rows" style="gap:4px"></div>
    <div class="bottom"><div class="label" id="st"></div><button class="btn" id="send">ODDAJ PONUDBO</button></div>
  </div>`);
  const used = () => GENRES.reduce((s, g) => s + (bids[g.id] || 0), 0);
  const draw = () => {
    const u = used();
    $('#left').textContent = 100 - u;
    $('#rows').innerHTML = GENRES.map((g) => {
      const v = bids[g.id] || 0;
      return `<div class="bidrow"><div class="fill" style="width:${v}%"></div><div class="n">${g.label}</div>
        <button data-g="${g.id}" data-d="-10" aria-label="Manj za ${g.label}" style="color:var(--muted)">−</button>
        <div class="v" style="color:${v ? 'var(--lime)' : 'var(--muted)'}">${v}</div>
        <button data-g="${g.id}" data-d="10" aria-label="Več za ${g.label}" style="color:var(--lime)">+</button></div>`;
    }).join('');
    $('#st').textContent = sent ? 'PONUDBA ODDANA. LAHKO JO ŠE SPREMENIŠ.' : u < 100 ? 'PORABI VSE KOVANCE.' : '';
    $('#send').disabled = u !== 100;
  };
  $('#rows').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = +b.dataset.d, g = b.dataset.g;
    const v = (bids[g] || 0) + d;
    if (v < 0 || used() + d > 100) return;
    bids[g] = v;
    buzz(10);
    draw();
  };
  $('#send').onclick = async () => {
    const clean = Object.fromEntries(Object.entries(bids).filter(([, v]) => v > 0));
    await S.api.saveMe(S.code, { bids: clean });
    S.me = { ...S.me, bids: clean };
    sent = true;
    buzz(80);
    draw();
  };
  draw();
}

function forging() {
  html(`<div class="phone"><div class="center">
    <div class="label">FAZA 5 / 6</div>
    <div class="cond pulse" style="font-size:64px;font-weight:800;line-height:1">KUJEMO<br>SKUPINE</div>
    <div class="muted" style="font-size:18px">Algoritem primerja tvoje probleme, ideje, odgovore in kovance.</div>
  </div></div>`);
}

function noGroup() {
  html(`<div class="phone"><div class="center">
    <div class="cond" style="font-size:48px;font-weight:800;line-height:1">NISI V SKUPINI</div>
    <div class="muted" style="font-size:18px">Pridružil si se po kovanju. Dvigni roko, Mojster te bo dodal.</div>
  </div></div>`);
}

async function loadGroup(kind) {
  const [groups, items, votes] = await Promise.all([S.api.groups(S.code), S.api.items(S.code), S.api.itemVotes(S.code)]);
  const no = S.me?.group_no;
  const g = groups.find((x) => x.no === no) || null;
  const mine = items.filter((i) => i.group_no === no && i.kind === kind);
  const count = (id) => votes.filter((v) => v.item_id === id).length;
  const myVotes = new Set(votes.filter((v) => v.voter === S.api.uid && mine.some((i) => i.id === v.item_id)).map((v) => v.item_id));
  return { g, items: mine.map((i) => ({ ...i, votes: count(i.id) })), myVotes, size: g?.members?.length || 3 };
}

function groupIdeas() {
  html(`<div class="phone">
    ${header(phaseLabel())}
    <div><h1>Tvoja skupina</h1><div class="muted" style="font-size:15px;margin-top:2px" id="sz"></div></div>
    <div class="box" style="padding:12px;display:flex;flex-direction:column;gap:8px"><div class="label lime">KAR VAS VEŽE</div><div class="chips" id="chips"></div></div>
    <div class="row">
      <label class="sr" for="gi">Nova ideja</label>
      <input id="gi" class="field grow" style="height:48px" maxlength="150" placeholder="Vrzi idejo, tudi butasto …">
      <button class="btn small" id="send">VRZI</button>
    </div>
    <div class="between" style="border-top:1px solid var(--line);padding-top:10px"><div class="label" id="cnt"></div><div class="label lime" id="left"></div></div>
    <div class="list" id="list"></div>
    <div class="foot bottom">NA PROJEKTORJU SE VIDI SAMO ŠTEVILO IDEJ.</div>
  </div>`);
  return groupVoting('idea', 3);
}

function groupName() {
  html(`<div class="phone">
    ${header(phaseLabel())}
    <div class="seedbox"><div class="label lime" id="seedl">VAŠE SEME</div><div style="font-size:17px;line-height:1.3;font-weight:500" id="seed">…</div></div>
    <div><h1>Kako se boste imenovali?</h1><div class="muted" style="font-size:15px;margin-top:2px">Ime ekipe ali aplikacije. Butasto je dovoljeno.</div></div>
    <div class="row">
      <label class="sr" for="gi">Predlog imena</label>
      <input id="gi" class="field grow" style="height:48px" maxlength="30" placeholder="Predlagaj ime …">
      <button class="btn small" id="send">VRZI</button>
    </div>
    <div class="between" style="border-top:1px solid var(--line);padding-top:10px"><div class="label" id="cnt"></div><div class="label lime" id="left"></div></div>
    <div class="names" id="list"></div>
    <div class="foot bottom">ZMAGA IME Z NAJVEČ GLASOVI. PRI IZENAČENJU ODLOČI ŽREB.</div>
  </div>`);
  return groupVoting('name', 2);
}

function groupVoting(kind, limit) {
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
      const { g, items, myVotes, size } = await loadGroup(kind);
      if ($('#sz')) $('#sz').textContent = `${size} člani. Ne veš, kdo so. Oni tudi ne.`;
      if ($('#chips') && g) $('#chips').innerHTML = (g.info?.chips || []).map((c) => `<div class="chip">${esc(c)}</div>`).join('') || '<div class="chip">NAKLJUČNO SREČO</div>';
      if ($('#seed') && g) $('#seed').textContent = g.seed || 'Seme še ni izbrano.';
      const left = limit - myVotes.size;
      $('#cnt').textContent = kind === 'idea' ? `${items.length} IDEJ V SKUPINI` : `${items.length} PREDLOGOV`;
      $('#left').textContent = `ŠE ${left} / ${limit} ${limit === 2 && left !== 1 ? 'GLASOVA' : limit === 2 ? 'GLAS' : 'GLASOV'}`;
      const sorted = items.slice().sort((a, b) => b.votes - a.votes || a.created_at.localeCompare(b.created_at));
      if (kind === 'idea') {
        $('#list').innerHTML = sorted.length ? sorted.map((i) => {
          const on = myVotes.has(i.id);
          return `<div class="vote-row ${on ? 'on' : ''}"><div class="t">${esc(i.body)}</div><button data-id="${i.id}" ${!on && left <= 0 ? 'disabled' : ''} aria-label="Všeč mi je">+${i.votes}</button></div>`;
        }).join('') : '<div class="muted">Prazno. Vrzi prvo idejo.</div>';
      } else {
        $('#list').innerHTML = sorted.length ? sorted.map((i) => {
          const on = myVotes.has(i.id);
          return `<button class="${on ? 'on' : ''}" data-id="${i.id}" ${!on && left <= 0 ? 'disabled' : ''}><span class="nm">${esc(i.body)}</span><span class="c">+${i.votes}</span></button>`;
        }).join('') : '<div class="muted">Prazno. Predlagaj prvo ime.</div>';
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

function revealScreen() {
  if (!isRevealed()) {
    html(`<div class="phone"><div class="center">
      <div class="label">FAZA 6 / 6 · RAZKRITJE</div>
      <div class="cond pulse" style="font-size:64px;font-weight:800;line-height:1">GLEJ<br>PROJEKTOR</div>
      <div class="muted" style="font-size:18px">Številke se razkrivajo ena za drugo. Tvoja pride.</div>
    </div></div>`);
    return;
  }
  document.body.classList.add('reveal-phone');
  buzz([200, 100, 200, 100, 400]);
  const scr = {
    every: 5000,
    async refresh() {
      const groups = await S.api.groups(S.code);
      const g = groups.find((x) => x.no === S.me.group_no) || { no: S.me.group_no, members: [] };
      const others = Math.max(0, (g.members?.length || 3) - 1);
      const word = others === 1 ? 'še eno zeleno ' : others === 2 ? 'še dve zeleni ' : 'še tri zelene ';
      const num = others === 1 ? 'številko' : others === 2 ? 'številki' : 'številke';
      html(`<div class="phone" style="background:var(--lime);color:var(--bg)">
        <div class="between"><span class="label" style="color:var(--bg)">FAZA 6 / 6 · RAZKRITJE</span><span class="label" style="color:var(--bg)">${g.members?.length || ''} ČLANI</span></div>
        <div class="center" style="gap:6px;flex:0">
          <div class="label" style="letter-spacing:.12em;color:var(--bg)">TVOJA SKUPINA</div>
          <div class="big-num">${g.no}</div>
          <div class="cond" style="font-size:44px;font-weight:800;line-height:1">${esc(g.name || 'SKUPINA ' + g.no)}</div>
        </div>
        <p style="margin:0;text-align:center;font-size:18px;line-height:1.35;font-weight:500">Dvigni telefon nad glavo. Poišči ${word}${num} ${g.no}.</p>
        <div style="background:var(--bg);color:var(--text);padding:14px;display:flex;flex-direction:column;gap:6px">
          <div class="label lime" style="font-size:11px">VAŠE SEME IDEJE</div>
          <div style="font-size:17px;line-height:1.3">${esc(g.seed || 'Seme izberete skupaj.')}</div>
          ${g.ambition != null ? `<div class="label" style="font-size:11px;margin-top:4px">STOPNJA (VIDITE SAMO VI): ${AMBITION_LABEL[g.ambition] || ''}</div>` : ''}
        </div>
      </div>`);
    },
  };
  return scr;
}

boot();
