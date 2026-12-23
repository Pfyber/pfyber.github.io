// Admin (samo za Mojstra): zapisi v živo, brisanje, odstranjevanje igralcev, zaklep sobe.
// Dostop: isti brskalnik kot projektor ali telefon, povezan s QR kodo.
import { createApi } from './api.js?v=11';
import { LEVEL_NAME, esc, short } from './content.js?v=11';

const app = document.getElementById('app');
const A = { api: null, room: null, tab: 'texts', d: null, last: '', armed: null, qr: false, busy: false };
document.body.style.setProperty('--acc', '#D9D4E7');
document.body.style.setProperty('--acc-ink', '#1A1530');

const tag = (id) => '#' + id.replace(/^bot-/, '').slice(0, 4).toUpperCase();
const KIND = { pain: 'PROBLEM', worst: 'GROZOTA', problem: 'PROBLEM EKIPE', idea: 'IDEJA', name: 'IME', who: 'KDO', today: 'KAKO ZDAJ', mvp: 'PRVA VERZIJA', pay: '10 € NA LETO' };

async function boot() {
  try {
    A.api = await createApi();
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get('h') && h.get('k')) {
      const ok = await A.api.claimAdmin(h.get('h'), h.get('k'));
      history.replaceState(null, '', location.pathname + location.search);
      if (!ok) return message('Povezava ni veljavna', 'Na računalniku odpri admin stran in skeniraj novo kodo.');
    }
  } catch (e) { return message('Ni povezave', e.message); }
  await load();
  setInterval(load, 2000);
}
function message(t, sub) { app.innerHTML = `<div class="phone"><div class="center"><h1>${esc(t)}</h1><div style="font-size:17px;max-width:340px;line-height:1.4">${esc(sub)}</div></div></div>`; A.last = ''; }

async function load() {
  if (A.busy) return;
  try {
    const room = await A.api.adminRoom();
    if (!room) return message('Ni sobe', 'Ta stran deluje v brskalniku, kjer teče projektor, ali na telefonu, ki ga povežeš s QR kodo.');
    const c = room.code, a = A.api;
    const [players, problems, ideas, items, groups, bans] = await Promise.all([a.players(c), a.problems(c), a.ideas(c), a.items(c), a.groups(c), a.bans(c)]);
    const ids = new Set(players.map((p) => p.id));
    const texts = [
      ...problems.map((x) => ({ ...x, table: 'problems', kind: 'pain' })),
      ...ideas.map((x) => ({ ...x, table: 'ideas' })),
      ...items.filter((x) => ids.has(x.author) || x.author !== room.host_id).map((x) => ({ ...x, table: 'group_items' })),
    ].sort((x, y) => y.created_at.localeCompare(x.created_at));
    A.room = room;
    A.d = { players, texts, groups, bans, ids };
    draw();
  } catch (e) { /* omrežje, poskusi znova */ }
}

const armedBtn = (key, label, sure) => `<button class="abtn ${A.armed === key ? 'sure' : ''}" data-act="${key}">${A.armed === key ? sure : label}</button>`;

function draw() {
  const { players, texts, groups, bans, ids } = A.d;
  const count = (id) => texts.filter((t) => t.author === id).length;
  const matched = groups.length > 0;
  const out = `<div class="phone awide">
    <div class="ticket"><span class="tt">ADMIN · SOBA ${esc(A.room.code)} · ${esc(LEVEL_NAME[A.room.phase] || 'ČAKALNICA')}</span></div>
    <div class="arow">
      <button class="abtn ${A.room.locked ? 'sure' : ''}" data-act="lock">${A.room.locked ? 'SOBA JE ZAKLENJENA · ODKLENI' : 'ZAKLENI SOBO'}</button>
      <button class="abtn" data-act="qr">${A.qr ? 'SKRIJ QR' : 'POVEŽI TELEFON'}</button>
    </div>
    ${A.qr ? '<div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px;align-items:center;text-align:center"><div class="qr" id="qr"></div><div style="font-size:15px;line-height:1.4">Skeniraj s svojim telefonom. <b>Koda da polne pravice, zato je ne kaži na projektorju.</b> Povezava velja tudi za naslednje sobe.</div></div>' : ''}
    <div class="arow tabs">
      <button class="abtn ${A.tab === 'texts' ? 'on' : ''}" data-act="tab:texts">ZAPISI · ${texts.length}</button>
      <button class="abtn ${A.tab === 'players' ? 'on' : ''}" data-act="tab:players">IGRALCI · ${players.length}</button>
    </div>
    ${A.tab === 'texts'
      ? texts.map((t) => `<div class="box amod"><div class="label">${KIND[t.kind] || ''} · ${tag(t.author)}</div><div class="abody">${esc(t.body)}</div>
          <div class="arow">${armedBtn(`del:${t.table}:${t.id}`, 'IZBRIŠI', 'RES IZBRIŠEM?')}${ids.has(t.author) ? armedBtn(`kick:${t.author}`, 'ODSTRANI IGRALCA', 'RES ODSTRANIM?') : ''}</div></div>`).join('') || '<div>Zaenkrat še nihče ni nič napisal.</div>'
      : players.slice().sort((x, y) => count(y.id) - count(x.id) || x.id.localeCompare(y.id)).map((p) => `<div class="box amod"><div class="between"><div class="cond" style="font-size:22px">${tag(p.id)}</div><div class="label">ZAPISI: ${count(p.id)}${p.group_no ? ` · EKIPA ${p.group_no}` : ''}</div></div>
          ${count(p.id) ? `<div class="abody">${esc(short(texts.find((t) => t.author === p.id).body, 90))}</div>` : ''}
          <div class="arow">${matched && !p.group_no ? `<button class="abtn" data-act="assign:${p.id}">DODAJ V EKIPO</button>` : ''}${armedBtn(`kick:${p.id}`, 'ODSTRANI IGRALCA', 'RES ODSTRANIM?')}</div></div>`).join('')
        + (bans.length ? `<div class="label" style="margin-top:12px">ODSTRANJENI · ${bans.length}</div>` + bans.map((b) => `<div class="box amod"><div class="between" style="align-items:center"><div class="cond" style="font-size:20px">${tag(b.id)}</div><button class="abtn" data-act="unban:${b.id}">DOVOLI VRNITEV</button></div></div>`).join('') : '')}
    <div class="foot">ODSTRANJEN TELEFON NE MORE NAZAJ V TO SOBO. KDOR POBRIŠE PODATKE BRSKALNIKA, LAHKO PRIDE KOT NOV IGRALEC, ZATO PO TEM ZAKLENI SOBO.</div>
  </div>`;
  if (out === A.last) return;
  A.last = out;
  app.innerHTML = out;
  if (A.qr) drawQR();
}

async function drawQR() {
  try {
    const { h, k } = await A.api.adminKey();
    const q = window.qrcode(0, 'M');
    q.addData(location.href.split(/[?#]/)[0] + (A.api.mode === 'demo' ? '?demo' : '') + `#h=${h}&k=${k}`);
    q.make();
    const el = document.getElementById('qr');
    if (el) el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch (e) { alert(e.message); }
}

// Izbrisano besedilo je lahko že prepisano v sobo ali ekipo (vroči problemi, ime, trg …).
async function scrub(bodies) {
  if (!bodies.length) return;
  const code = A.room.code;
  const bad = (v) => !!v && bodies.some((b) => v === b || short(b, 160) === v || (v.startsWith(b + ' ') && /^\d+$/.test(v.slice(b.length + 1))));
  const [room, groups] = await Promise.all([A.api.getRoom(code), A.api.groups(code)]);
  const data = { ...(room.data || {}) };
  if (data.hot) data.hot = data.hot.filter((p) => !bad(p.body));
  if (data.market) data.market = data.market.map((m) => ({ ...m, name: bad(m.name) ? 'EKIPA BREZ IMENA' : m.name, idea: bad(m.idea) ? '(izbrisano)' : m.idea, problem: bad(m.problem) ? '' : m.problem, who: bad(m.who) ? '' : m.who }));
  if (JSON.stringify(data) !== JSON.stringify(room.data || {})) await A.api.setRoom(code, { data });
  for (const g of groups) {
    const patch = {};
    if (bad(g.name)) patch.name = null;
    if (bad(g.seed)) patch.seed = null;
    const cv = Object.fromEntries(Object.entries(g.canvas || {}).filter(([, v]) => !bad(v)));
    if (Object.keys(cv).length !== Object.keys(g.canvas || {}).length) patch.canvas = cv;
    // »Zakaj vi« in čipi lahko citirajo izbrisan problem
    const quoted = (t) => bodies.some((b) => { const s = b.replace(/[.!?\s]+$/, ''); return t.toLowerCase().includes(short(s, 22).replace(/…$/, '').toLowerCase()); });
    const info = { ...g.info };
    if (info.why && quoted(info.why)) info.why = 'Algoritem pravi, da vas veže več, kot si mislite.';
    if (info.chips) info.chips = info.chips.filter((c) => !quoted(c));
    if (bad(info.fallback)) info.fallback = null;
    if (JSON.stringify(info) !== JSON.stringify(g.info)) patch.info = info;
    if (Object.keys(patch).length) await A.api.updateGroup(code, g.no, patch);
  }
  // kopije istega besedila (npr. problem, ki ga je projektor dodal na seznam ekipe)
  for (const i of await A.api.items(code)) if (bad(i.body)) await A.api.removeText(code, 'group_items', i.id);
}

let armT = null;
app.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || A.busy) return;
  const key = b.dataset.act;
  const [act, x, id] = key.split(':');
  if (act === 'tab') { A.tab = x; A.armed = null; return draw(); }
  if (act === 'qr') { A.qr = !A.qr; return draw(); }
  if ((act === 'del' || act === 'kick') && A.armed !== key) {
    A.armed = key;
    clearTimeout(armT);
    armT = setTimeout(() => { A.armed = null; draw(); }, 4000);
    return draw();
  }
  A.busy = true;
  A.armed = null;
  const code = A.room.code;
  try {
    if (act === 'lock') await A.api.setRoom(code, { locked: !A.room.locked });
    if (act === 'del') {
      const t = A.d.texts.find((q) => q.id === id);
      await A.api.removeText(code, x, id);
      if (t) await scrub([t.body]);
    }
    if (act === 'kick') {
      const bodies = (await Promise.all([A.api.problems(code), A.api.ideas(code), A.api.items(code)])).flat().filter((t) => t.author === x).map((t) => t.body);
      await A.api.kick(code, x);
      await scrub(bodies);
    }
    if (act === 'unban') await A.api.unban(code, x);
    if (act === 'assign') {
      const g = A.d.groups.slice().sort((p, q) => p.members.length - q.members.length)[0];
      await A.api.assign(code, x, g.no, [...g.members, x]);
    }
  } catch (err) { alert('Ni uspelo: ' + err.message); }
  A.busy = false;
  load();
});

boot();
