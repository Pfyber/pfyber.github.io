// Podatkovni sloj. Isti vmesnik za Supabase (live) in brskalnik (demo).

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=11';
import { QUESTIONS, SCENES, CARDS, IDEA_CARDS, INVEST_TOTAL, INVEST_STEP, hashIdx, hateDeck } from './content.js?v=11';

const uuid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  }));

export async function createApi() {
  const forceDemo = new URLSearchParams(location.search).has('demo');
  if (SUPABASE_URL && SUPABASE_ANON_KEY && !forceDemo) return liveApi();
  return demoApi();
}

const IDEA_COLS = 'id,author,problem_id,kind,parent,meta,body,created_at';

// =====================================================================
// LIVE: Supabase
// =====================================================================
async function liveApi() {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true } });
  let { data: { session } } = await sb.auth.getSession();
  if (!session) {
    const { data, error } = await sb.auth.signInAnonymously();
    if (error) throw new Error('Prijava ni uspela: ' + error.message);
    session = data.session;
  }
  const uid = session.user.id;
  const ok = ({ data, error }) => {
    if (error) throw new Error(error.message);
    return data;
  };
  const rows = async (q) => ok(await q) || [];
  const dupOk = (error) => { if (error && error.code !== '23505') throw new Error(error.message); };

  return {
    mode: 'live',
    uid,
    async createRoom(code) {
      ok(await sb.from('rooms').insert({ code, host_id: uid }));
      return this.getRoom(code);
    },
    async getRoom(code) { return ok(await sb.from('rooms').select('*').eq('code', code).maybeSingle()); },
    async setRoom(code, patch) { ok(await sb.from('rooms').update(patch).eq('code', code)); },
    watchRoom(code, cb) {
      let last = '';
      const fire = async () => {
        try {
          const [r, me] = await Promise.all([this.getRoom(code), this.me(code)]);
          const key = JSON.stringify([r, !!me, me?.group_no]);
          if (key !== last) { last = key; cb(r); }
        } catch (e) { /* omrežje, poskusi znova */ }
      };
      const ch = sb.channel('room-' + code + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `code=eq.${code}` }, fire)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'players', filter: `id=eq.${uid}` }, fire)
        .subscribe();
      const t = setInterval(fire, 3000);
      fire();
      return () => { clearInterval(t); sb.removeChannel(ch); };
    },
    async join(code) {
      const me = await this.me(code);
      if (me) return me;
      const { error } = await sb.from('players').insert({ room: code, id: uid });
      if (error) {
        const banned = ok(await sb.from('bans').select('id').eq('room', code).eq('id', uid));
        const room = await this.getRoom(code);
        throw new Error(banned?.length ? 'BANNED' : room?.locked ? 'LOCKED' : error.message);
      }
      return this.me(code);
    },
    async me(code) { return ok(await sb.from('players').select('*').eq('room', code).eq('id', uid).maybeSingle()); },
    async saveMe(code, patch) { ok(await sb.from('players').update(patch).eq('room', code).eq('id', uid)); },
    async players(code) { return rows(sb.from('players').select('*').eq('room', code)); },

    async addProblem(code, cat, body) { ok(await sb.from('problems').insert({ room: code, cat, body, author: uid })); },
    async problems(code) { return rows(sb.from('problems').select('id,author,cat,body,created_at').eq('room', code).order('created_at')); },
    async problemVotes(code) { return rows(sb.from('problem_votes').select('problem_id,voter').eq('room', code)); },
    async voteProblem(code, id) { const { error } = await sb.from('problem_votes').insert({ room: code, problem_id: id, voter: uid }); dupOk(error); },

    async addIdea(code, body, problemId, kind = 'free', parent = null, meta = {}) {
      ok(await sb.from('ideas').insert({ room: code, body, problem_id: problemId || null, kind, parent, meta, author: uid }));
    },
    async ideas(code) { return rows(sb.from('ideas').select(IDEA_COLS).eq('room', code).order('created_at')); },
    async ideaVotes(code) { return rows(sb.from('idea_votes').select('idea_id,voter').eq('room', code)); },
    async voteIdea(code, id) { const { error } = await sb.from('idea_votes').insert({ room: code, idea_id: id, voter: uid }); dupOk(error); },
    async unvoteIdea(code, id) { ok(await sb.from('idea_votes').delete().eq('idea_id', id).eq('voter', uid)); },

    async writeGroups(code, groups) {
      ok(await sb.from('groups').delete().eq('room', code));
      ok(await sb.from('players').update({ group_no: null }).eq('room', code));
      ok(await sb.from('groups').insert(groups.map((g) => ({ room: code, no: g.no, members: g.members, ambition: g.ambition, info: g.info }))));
      for (const g of groups) ok(await sb.from('players').update({ group_no: g.no }).eq('room', code).in('id', g.members));
    },
    async groups(code) { return rows(sb.from('groups').select('*').eq('room', code).order('no')); },
    async updateGroup(code, no, patch) { ok(await sb.from('groups').update(patch).eq('room', code).eq('no', no)); },

    async addItem(code, groupNo, kind, body) { ok(await sb.from('group_items').insert({ room: code, group_no: groupNo, kind, body, author: uid })); },
    async items(code) { return rows(sb.from('group_items').select('id,group_no,kind,author,body,created_at').eq('room', code).order('created_at')); },
    async itemVotes(code) { return rows(sb.from('group_votes').select('item_id,group_no,voter').eq('room', code)); },
    async voteItem(code, item) { const { error } = await sb.from('group_votes').insert({ room: code, item_id: item.id, group_no: item.group_no, voter: uid }); dupOk(error); },
    async unvoteItem(code, itemId) { ok(await sb.from('group_votes').delete().eq('item_id', itemId).eq('voter', uid)); },

    // ---------- moderiranje (gostitelj ali povezan admin) ----------
    async adminKey() {
      const own = async () => ok(await sb.from('host_keys').select('key').eq('host', uid).maybeSingle());
      let k = await own();
      if (!k) { await sb.from('host_keys').insert({ host: uid }); k = await own(); }
      return { h: uid, k: k.key };
    },
    async claimAdmin(h, k) { return ok(await sb.rpc('claim_admin', { h, k })); },
    async adminRoom() {
      const hosts = ok(await sb.from('host_admins').select('host').eq('id', uid)).map((x) => x.host);
      const list = ok(await sb.from('rooms').select('*').in('host_id', [uid, ...hosts]).order('created_at', { ascending: false }).limit(1));
      return list[0] || null;
    },
    async kick(code, id) { ok(await sb.rpc('kick_player', { r: code, p: id })); },
    async bans(code) { return rows(sb.from('bans').select('id').eq('room', code)); },
    async unban(code, id) { ok(await sb.from('bans').delete().eq('room', code).eq('id', id)); },
    async removeText(code, table, id) { ok(await sb.from(table).delete().eq('id', id)); },
    async assign(code, id, no, members) {
      ok(await sb.from('groups').update({ members }).eq('room', code).eq('no', no));
      ok(await sb.from('players').update({ group_no: no }).eq('room', code).eq('id', id));
    },
  };
}

// =====================================================================
// DEMO: vse v localStorage, zavihki se sinhronizirajo prek BroadcastChannel
// =====================================================================
const KEY = 'ss27-demo-db-v3';
const empty = () => ({ rooms: {}, players: [], problems: [], problem_votes: [], ideas: [], idea_votes: [], groups: [], group_items: [], group_votes: [], bans: [] });

function demoApi() {
  let uid = sessionStorage.getItem('ss27-uid');
  if (!uid) { uid = uuid(); sessionStorage.setItem('ss27-uid', uid); }
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('ss27-demo') : null;
  const listeners = new Set();
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || empty(); } catch { return empty(); } };
  const save = (db) => {
    localStorage.setItem(KEY, JSON.stringify(db));
    bc?.postMessage('change');
    listeners.forEach((f) => f());
  };
  const tx = (fn) => { const db = load(); const r = fn(db); save(db); return r; };
  bc && (bc.onmessage = () => listeners.forEach((f) => f()));
  window.addEventListener('storage', (e) => { if (e.key === KEY) listeners.forEach((f) => f()); });

  const isHost = (db, code) => db.rooms[code]?.host_id === uid;
  const myGroup = (db, code) => db.players.find((p) => p.room === code && p.id === uid)?.group_no;
  const scopeGroup = (db, code, list, key = 'group_no') => isHost(db, code) ? list : list.filter((x) => x[key] === myGroup(db, code));
  const now = () => new Date().toISOString();

  return {
    mode: 'demo',
    get uid() { return uid; },
    async createRoom(code) {
      tx((db) => { db.rooms[code] = { code, host_id: uid, phase: 'lobby', step: 0, ends_at: null, data: {}, locked: false, created_at: now() }; });
      return this.getRoom(code);
    },
    async getRoom(code) { return load().rooms[code] || null; },
    async setRoom(code, patch) { tx((db) => { Object.assign(db.rooms[code], patch); }); },
    watchRoom(code, cb) {
      let last = '';
      const fire = () => {
        const db = load();
        const r = db.rooms[code] || null;
        const me = db.players.find((p) => p.room === code && p.id === uid);
        const key = JSON.stringify([r, !!me, me?.group_no]);
        if (key !== last) { last = key; cb(r); }
      };
      listeners.add(fire);
      fire();
      return () => listeners.delete(fire);
    },
    async join(code) {
      const cur = load();
      if (cur.bans.some((b) => b.room === code && b.id === uid)) throw new Error('BANNED');
      if (cur.rooms[code]?.locked && !cur.players.some((p) => p.room === code && p.id === uid)) throw new Error('LOCKED');
      tx((db) => {
        if (!db.players.find((p) => p.room === code && p.id === uid)) db.players.push({ room: code, id: uid, answers: {}, bids: {}, scenes: [], invest: {}, group_no: null, joined_at: now() });
      });
      return this.me(code);
    },
    async me(code) { return load().players.find((p) => p.room === code && p.id === uid) || null; },
    async saveMe(code, patch) { tx((db) => { Object.assign(db.players.find((p) => p.room === code && p.id === uid), patch); }); },
    async players(code) { return load().players.filter((p) => p.room === code); },

    async addProblem(code, cat, body) { tx((db) => db.problems.push({ id: uuid(), room: code, author: uid, cat, body, created_at: now() })); },
    async problems(code) { return load().problems.filter((p) => p.room === code); },
    async problemVotes(code) { const db = load(); return db.problem_votes.filter((v) => v.room === code && (isHost(db, code) || v.voter === uid)); },
    async voteProblem(code, id) {
      tx((db) => { if (!db.problem_votes.find((v) => v.problem_id === id && v.voter === uid)) db.problem_votes.push({ room: code, problem_id: id, voter: uid }); });
    },

    async addIdea(code, body, problemId, kind = 'free', parent = null, meta = {}) {
      tx((db) => db.ideas.push({ id: uuid(), room: code, author: uid, problem_id: problemId || null, kind, parent, meta, body, created_at: now() }));
    },
    async ideas(code) { return load().ideas.filter((p) => p.room === code); },
    async ideaVotes(code) { const db = load(); return db.idea_votes.filter((v) => v.room === code && (isHost(db, code) || v.voter === uid)); },
    async voteIdea(code, id) {
      tx((db) => {
        const mine = db.idea_votes.filter((v) => v.room === code && v.voter === uid);
        if (mine.length < 3 && !mine.find((v) => v.idea_id === id)) db.idea_votes.push({ room: code, idea_id: id, voter: uid });
      });
    },
    async unvoteIdea(code, id) { tx((db) => { db.idea_votes = db.idea_votes.filter((v) => !(v.idea_id === id && v.voter === uid)); }); },

    async writeGroups(code, groups) {
      tx((db) => {
        db.groups = db.groups.filter((g) => g.room !== code);
        db.players.forEach((p) => { if (p.room === code) p.group_no = null; });
        for (const g of groups) {
          db.groups.push({ room: code, no: g.no, members: g.members, ambition: g.ambition, info: g.info, canvas: {}, name: null, seed: null });
          db.players.forEach((p) => { if (p.room === code && g.members.includes(p.id)) p.group_no = g.no; });
        }
      });
    },
    async groups(code) {
      const db = load();
      return scopeGroup(db, code, db.groups.filter((g) => g.room === code), 'no').sort((a, b) => a.no - b.no);
    },
    async updateGroup(code, no, patch) { tx((db) => { Object.assign(db.groups.find((g) => g.room === code && g.no === no), patch); }); },

    async addItem(code, groupNo, kind, body) { tx((db) => db.group_items.push({ id: uuid(), room: code, group_no: groupNo, kind, author: uid, body, created_at: now() })); },
    async items(code) { const db = load(); return scopeGroup(db, code, db.group_items.filter((i) => i.room === code)); },
    async itemVotes(code) { const db = load(); return scopeGroup(db, code, db.group_votes.filter((v) => v.room === code)); },
    async voteItem(code, item) {
      tx((db) => { if (!db.group_votes.find((v) => v.item_id === item.id && v.voter === uid)) db.group_votes.push({ room: code, item_id: item.id, group_no: item.group_no, voter: uid }); });
    },
    async unvoteItem(code, itemId) { tx((db) => { db.group_votes = db.group_votes.filter((v) => !(v.item_id === itemId && v.voter === uid)); }); },

    // ---------- moderiranje ----------
    async adminKey() { return { h: 'demo', k: 'demo' }; },
    async claimAdmin() { return true; },
    async adminRoom() {
      const room = Object.values(load().rooms).sort((a, b) => b.created_at.localeCompare(a.created_at))[0] || null;
      if (room) uid = room.host_id; // demo: admin zavihek prevzame vlogo gostitelja
      return room;
    },
    async kick(code, id) {
      tx((db) => {
        db.bans.push({ room: code, id });
        const drop = (t, key) => { db[t] = db[t].filter((x) => !(x.room === code && x[key] === id)); };
        ['problems', 'ideas', 'group_items'].forEach((t) => drop(t, 'author'));
        ['problem_votes', 'idea_votes', 'group_votes'].forEach((t) => drop(t, 'voter'));
        db.groups.forEach((g) => { if (g.room === code) g.members = g.members.filter((m) => m !== id); });
        drop('players', 'id');
      });
    },
    async bans(code) { return load().bans.filter((b) => b.room === code); },
    async unban(code, id) { tx((db) => { db.bans = db.bans.filter((b) => !(b.room === code && b.id === id)); }); },
    async removeText(code, table, id) { tx((db) => { db[table] = db[table].filter((x) => x.id !== id); }); },
    async assign(code, id, no, members) {
      tx((db) => {
        db.groups.find((g) => g.room === code && g.no === no).members = members;
        db.players.find((p) => p.room === code && p.id === id).group_no = no;
      });
    },

    // ---------- samo demo: boti ----------
    async addBots(code, n) {
      tx((db) => {
        for (let i = 0; i < n; i++) db.players.push({ room: code, id: 'bot-' + uuid(), bot: true, answers: {}, bids: {}, scenes: [], invest: {}, group_no: null, joined_at: now() });
      });
    },
    async resetDemo() { localStorage.removeItem(KEY); bc?.postMessage('change'); },
    async botTick(code) { tx((db) => botStep(db, code)); },
  };
}

// ---------------------------------------------------------------------
const BOT_PAINS = [
  'Ko je vsak test objavljen drugje.', 'Ko v ranked dobim same toksične soigralce.', 'Ko mama vsak teden meče stran hrano.',
  'Ko se nihče ne zmeni, kdo plača kaj.', 'Ko kupim rabljen telefon in crkne čez teden dni.', 'Ko dedek ne zna uporabljati telefona.',
  'Ko pozabim, koliko sem nazadnje dvignil v fitnesu.', 'Ko so za en žur štirje klepeti in nihče ne ve, kje je.', 'Ko lokalni bendi nimajo kje objaviti koncerta.',
];
const BOT_WORST = [
  'App, ki ti vsakih 5 minut pošlje obvestilo, da si pozabil na test.',
  'Hladilnik, ki kriči, ko ga odpreš.',
  'Iskalnik soigralcev, ki te poveže samo z najbolj toksičnimi.',
  'Račun razdeli tako, da vedno plača tisti, ki je jedel najmanj.',
  'App za dedka, ki ima 400 gumbov in nobenega napisa.',
];
const BOT_CARD = {
  who: ['17-letni gamer iz Kranja', 'Mama, ki kuha za štiri', 'Dijak, ki vozi na šolo z avtobusom', 'Lastnik male trgovine'],
  today: ['Na Discordu in upa na najboljše', 'Na listek na hladilniku', 'Sprašuje prijatelje v klepetu', 'Sploh ne, samo jezi se'],
  mvp: ['Spletna stran z obrazcem in seznamom', 'Discord bot s tremi ukazi', 'Ena stran na GitHub Pages', 'ESP32 z enim gumbom in LED'],
  pay: ['Ker prihrani eno uro na teden', 'Ker je ceneje kot ena pica', 'Ker se ne skrega več s prijatelji', 'Ker brez tega izgubi denar'],
};
const BOT_NAMES = ['BOSS TEST', 'NOČNE SOVE', 'UČBENIK.EXE', 'ZADNJA MINUTA', 'OGLAS 42', 'TOKEN KLANEC', 'KROMPIR D.O.O.', 'COLD START'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const chance = (p) => Math.random() < p;

function botStep(db, code) {
  const room = db.rooms[code];
  if (!room) return;
  const t = new Date().toISOString();
  const bots = db.players.filter((p) => p.room === code && p.bot);
  const step = room.step;
  for (const b of bots) {
    const ideas = db.ideas.filter((i) => i.room === code);
    if (room.phase === 'scenes') {
      if (!b.scenes.length && chance(0.4)) {
        const fav = ['gaming', 'sport', 'cars', 'music', 'food', 'tech', 'social', 'books', 'nature', 'mountains'];
        b.scenes = [...new Set([pick(fav), pick(fav), pick(SCENES).id, pick(SCENES).id, pick(SCENES).id])].slice(0, 3 + Math.floor(Math.random() * 3));
      }
    } else if (room.phase === 'hate') {
      const hate = { ...(b.answers.hate || {}) };
      for (const c of hateDeck(b.scenes, b.id).filter((x) => !(x.id in hate)).slice(0, 2)) hate[c.id] = chance(0.45) ? 1 : 0;
      b.answers = { ...b.answers, hate };
    } else if (room.phase === 'pains') {
      const mine = db.problems.filter((p) => p.room === code && p.author === b.id).length;
      if (mine < 1 && chance(0.2)) db.problems.push({ id: uuid(), room: code, author: b.id, cat: 'pain', body: pick(BOT_PAINS), created_at: t });
      const others = db.problems.filter((p) => p.room === code && p.author !== b.id);
      if (others.length && chance(0.5)) {
        const p = pick(others);
        if (!db.problem_votes.find((v) => v.problem_id === p.id && v.voter === b.id)) db.problem_votes.push({ room: code, problem_id: p.id, voter: b.id });
      }
    } else if (room.phase === 'worst') {
      const hot = room.data?.hot || [];
      if (step === 0 && hot.length && !ideas.some((i) => i.author === b.id && i.kind === 'worst') && chance(0.3)) {
        const p = hot[hashIdx(b.id, hot.length)];
        db.ideas.push({ id: uuid(), room: code, author: b.id, problem_id: null, kind: 'worst', parent: null, meta: { problem: p.body }, body: pick(BOT_WORST), created_at: t });
      }
      if (step === 1) {
        const votes = db.idea_votes.filter((v) => v.room === code && v.voter === b.id);
        const worst = ideas.filter((i) => i.kind === 'worst' && i.author !== b.id);
        if (votes.length < 3 && worst.length && chance(0.4)) {
          const w = pick(worst);
          if (!votes.find((v) => v.idea_id === w.id)) db.idea_votes.push({ room: code, idea_id: w.id, voter: b.id });
        }
      }
    } else if (room.phase === 'shark') {
      const used = Object.values(b.invest || {}).reduce((x, y) => x + y, 0);
      const own = db.groups.find((g) => g.room === code && g.no === b.group_no)?.info?.mk;
      const pool = (room.data?.market || []).filter((m) => m.k !== own);
      if (used < INVEST_TOTAL && pool.length && chance(0.4)) {
        const m = pick(pool);
        const amt = Math.min(INVEST_TOTAL - used, INVEST_STEP * pick([1, 2, 3]));
        b.invest = { ...(b.invest || {}), [m.k]: ((b.invest || {})[m.k] || 0) + amt };
      }
    } else if (room.phase === 'vibe') {
      const q = QUESTIONS[step];
      if (q && b.answers[q.id] == null && chance(0.35)) {
        b.answers[q.id] = q.id === 'ambition' ? pick([0, 0, 1, 1, 1, 2]) : q.id === 'slacker' ? pick([0, 1, 1, 2, 3]) : Math.floor(Math.random() * q.o.length);
      }
    } else if (['g_prob', 'g_seed', 'g_canvas', 'g_name'].includes(room.phase) && b.group_no) {
      const kind = room.phase === 'g_prob' ? 'problem' : room.phase === 'g_seed' ? 'idea' : room.phase === 'g_name' ? 'name' : CARDS[step]?.id;
      if (!kind) continue;
      const limit = kind === 'idea' || kind === 'name' ? 2 : 1;
      const mine = db.group_items.filter((i) => i.room === code && i.author === b.id && i.kind === kind).length;
      const pool = kind === 'problem' ? BOT_PAINS : kind === 'idea' ? IDEA_CARDS[0].o.map((f) => `${f} ${pick(IDEA_CARDS[1].o)}, ${pick(IDEA_CARDS[2].o)}`) : kind === 'name' ? BOT_NAMES : BOT_CARD[kind];
      if (mine < 1 && chance(kind === 'problem' ? 0.05 : 0.25)) db.group_items.push({ id: uuid(), room: code, group_no: b.group_no, kind, author: b.id, body: pick(pool), created_at: t });
      const items = db.group_items.filter((i) => i.room === code && i.group_no === b.group_no && i.kind === kind);
      const myVotes = db.group_votes.filter((v) => v.voter === b.id && items.some((i) => i.id === v.item_id));
      if (items.length && myVotes.length < limit && chance(0.35)) {
        const it = pick(items);
        if (!myVotes.find((v) => v.item_id === it.id)) db.group_votes.push({ room: code, item_id: it.id, group_no: b.group_no, voter: b.id });
      }
    }
  }
}

