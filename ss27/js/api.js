// Podatkovni sloj. Isti vmesnik za Supabase (live) in brskalnik (demo).

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { QUESTIONS, GENRES, CATS } from './content.js';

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

  return {
    mode: 'live',
    uid,
    async createRoom(code) {
      ok(await sb.from('rooms').insert({ code, host_id: uid }));
      return this.getRoom(code);
    },
    async getRoom(code) {
      return ok(await sb.from('rooms').select('*').eq('code', code).maybeSingle());
    },
    async setRoom(code, patch) {
      ok(await sb.from('rooms').update(patch).eq('code', code));
    },
    watchRoom(code, cb) {
      let last = '';
      const fire = async () => {
        try {
          const r = await this.getRoom(code);
          const key = JSON.stringify(r);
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
      ok(await sb.from('players').insert({ room: code, id: uid }));
      return this.me(code);
    },
    async me(code) {
      return ok(await sb.from('players').select('*').eq('room', code).eq('id', uid).maybeSingle());
    },
    async saveMe(code, patch) {
      ok(await sb.from('players').update(patch).eq('room', code).eq('id', uid));
    },
    async players(code) { return rows(sb.from('players').select('*').eq('room', code)); },

    async addProblem(code, cat, body) { ok(await sb.from('problems').insert({ room: code, cat, body, author: uid })); },
    async problems(code) { return rows(sb.from('problems').select('id,author,cat,body,created_at').eq('room', code).order('created_at')); },
    async problemVotes(code) { return rows(sb.from('problem_votes').select('problem_id,voter').eq('room', code)); },
    async voteProblem(code, id) {
      const { error } = await sb.from('problem_votes').insert({ room: code, problem_id: id, voter: uid });
      if (error && error.code !== '23505') throw new Error(error.message);
    },

    async addIdea(code, body, problemId) { ok(await sb.from('ideas').insert({ room: code, body, problem_id: problemId || null, author: uid })); },
    async ideas(code) { return rows(sb.from('ideas').select('id,author,problem_id,body,created_at').eq('room', code).order('created_at')); },
    async ideaVotes(code) { return rows(sb.from('idea_votes').select('idea_id,voter').eq('room', code)); },
    async voteIdea(code, id) {
      const { error } = await sb.from('idea_votes').insert({ room: code, idea_id: id, voter: uid });
      if (error && error.code !== '23505') throw new Error(error.message);
    },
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
    async voteItem(code, item) {
      const { error } = await sb.from('group_votes').insert({ room: code, item_id: item.id, group_no: item.group_no, voter: uid });
      if (error && error.code !== '23505') throw new Error(error.message);
    },
    async unvoteItem(code, itemId) { ok(await sb.from('group_votes').delete().eq('item_id', itemId).eq('voter', uid)); },
  };
}

// =====================================================================
// DEMO: vse v localStorage, zavihki se sinhronizirajo prek BroadcastChannel
// =====================================================================
const KEY = 'ss27-demo-db';
const empty = () => ({ rooms: {}, players: [], problems: [], problem_votes: [], ideas: [], idea_votes: [], groups: [], group_items: [], group_votes: [] });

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
  const scopeGroup = (db, code, list) => isHost(db, code) ? list : list.filter((x) => x.group_no === myGroup(db, code));
  const now = () => new Date().toISOString();

  const api = {
    mode: 'demo',
    uid,
    async createRoom(code) {
      tx((db) => { db.rooms[code] = { code, host_id: uid, phase: 'lobby', step: 0, ends_at: null, created_at: now() }; });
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
        const key = JSON.stringify([r, me?.group_no]);
        if (key !== last) { last = key; cb(r); }
      };
      listeners.add(fire);
      fire();
      return () => listeners.delete(fire);
    },
    async join(code) {
      tx((db) => {
        if (!db.players.find((p) => p.room === code && p.id === uid)) db.players.push({ room: code, id: uid, answers: {}, bids: {}, group_no: null, joined_at: now() });
      });
      return this.me(code);
    },
    async me(code) { return load().players.find((p) => p.room === code && p.id === uid) || null; },
    async saveMe(code, patch) { tx((db) => { Object.assign(db.players.find((p) => p.room === code && p.id === uid), patch); }); },
    async players(code) { return load().players.filter((p) => p.room === code); },

    async addProblem(code, cat, body) { tx((db) => db.problems.push({ id: uuid(), room: code, author: uid, cat, body, created_at: now() })); },
    async problems(code) { return load().problems.filter((p) => p.room === code); },
    async problemVotes(code) {
      const db = load();
      return db.problem_votes.filter((v) => v.room === code && (isHost(db, code) || v.voter === uid));
    },
    async voteProblem(code, id) {
      tx((db) => { if (!db.problem_votes.find((v) => v.problem_id === id && v.voter === uid)) db.problem_votes.push({ room: code, problem_id: id, voter: uid }); });
    },

    async addIdea(code, body, problemId) { tx((db) => db.ideas.push({ id: uuid(), room: code, author: uid, problem_id: problemId || null, body, created_at: now() })); },
    async ideas(code) { return load().ideas.filter((p) => p.room === code); },
    async ideaVotes(code) {
      const db = load();
      return db.idea_votes.filter((v) => v.room === code && (isHost(db, code) || v.voter === uid));
    },
    async voteIdea(code, id) {
      tx((db) => {
        const mine = db.idea_votes.filter((v) => v.room === code && v.voter === uid);
        if (mine.length < 5 && !mine.find((v) => v.idea_id === id)) db.idea_votes.push({ room: code, idea_id: id, voter: uid });
      });
    },
    async unvoteIdea(code, id) { tx((db) => { db.idea_votes = db.idea_votes.filter((v) => !(v.idea_id === id && v.voter === uid)); }); },

    async writeGroups(code, groups) {
      tx((db) => {
        db.groups = db.groups.filter((g) => g.room !== code);
        db.players.forEach((p) => { if (p.room === code) p.group_no = null; });
        for (const g of groups) {
          db.groups.push({ room: code, no: g.no, members: g.members, ambition: g.ambition, info: g.info, name: null, seed: null });
          db.players.forEach((p) => { if (p.room === code && g.members.includes(p.id)) p.group_no = g.no; });
        }
      });
    },
    async groups(code) {
      const db = load();
      return scopeGroup(db, code, db.groups.filter((g) => g.room === code).map((g) => ({ ...g, group_no: g.no }))).sort((a, b) => a.no - b.no);
    },
    async updateGroup(code, no, patch) { tx((db) => { Object.assign(db.groups.find((g) => g.room === code && g.no === no), patch); }); },

    async addItem(code, groupNo, kind, body) { tx((db) => db.group_items.push({ id: uuid(), room: code, group_no: groupNo, kind, author: uid, body, created_at: now() })); },
    async items(code) { const db = load(); return scopeGroup(db, code, db.group_items.filter((i) => i.room === code)); },
    async itemVotes(code) { const db = load(); return scopeGroup(db, code, db.group_votes.filter((v) => v.room === code)); },
    async voteItem(code, item) {
      tx((db) => { if (!db.group_votes.find((v) => v.item_id === item.id && v.voter === uid)) db.group_votes.push({ room: code, item_id: item.id, group_no: item.group_no, voter: uid }); });
    },
    async unvoteItem(code, itemId) { tx((db) => { db.group_votes = db.group_votes.filter((v) => !(v.item_id === itemId && v.voter === uid)); }); },

    // ---------- samo demo: boti ----------
    async addBots(code, n) {
      tx((db) => {
        for (let i = 0; i < n; i++) db.players.push({ room: code, id: 'bot-' + uuid(), bot: true, answers: {}, bids: {}, group_no: null, joined_at: now() });
      });
    },
    async resetDemo() { localStorage.removeItem(KEY); bc?.postMessage('change'); },
    async botTick(code) {
      tx((db) => botStep(db, code));
    },
  };
  return api;
}

// ---------------------------------------------------------------------
const BOT_PROBLEMS = [
  ['sola', 'Nikoli ne vem, kdaj je kateri test. Vse je raztreseno po eAsistentu in Teamsih.'],
  ['scena', 'Ne najdem soigralcev za ranked, ki niso toksični.'],
  ['doma', 'Mama vsak teden vrže stran hrano, ker pozabi, kaj je v hladilniku.'],
  ['frendi', 'Ko gremo ven, se nihče ne zmeni, kdo plača kaj.'],
  ['sola', 'Ko si bolan, ne veš točno, kaj si zamudil.'],
  ['sola', 'Malice ne moreš odjaviti pravočasno, ker pozabiš.'],
  ['doma', 'Dedek ne zna uporabljati telefona, jaz pa nimam časa razlagati.'],
  ['scena', 'Ne vem, ali napredujem v fitnesu, ker pozabim, kaj sem dvignil.'],
  ['frendi', 'Za vsak žur so štirje skupinski klepeti in nihče ne ve, kje je.'],
  ['scena', 'Lokalni bendi nimajo kje oglaševati koncertov.'],
  ['doma', 'Z bratom se vsak dan kregava, kdo je na vrsti za posodo.'],
  ['scena', 'Ne vem, kdaj moram na servis in kakšna je normalna cena.'],
];
const BOT_IDEAS = [
  'Kviz iz tvojih zapiskov, ki te dan pred testom napade z vprašanji.',
  'Hladilnik v telefonu: slikaš račun, app te opomni, preden se kaj pokvari.',
  'Iskalnik soigralcev, ki ocenjuje vedenje namesto ranka.',
  'En link za žur: kje, kdaj in kdo prinese kaj.',
  'Slikaš račun, app ga razdeli med prijatelje.',
  'Koledar koncertov lokalnih bendov. Bend plača 10 € na leto.',
  'Dedkov zaslon: štirje veliki gumbi, ki jih vnuk nastavi na daljavo.',
  'Gospodinjska opravila s točkami in tedensko nagrado.',
];
const BOT_GROUP_IDEAS = [
  'Roguelike, kjer je vsak boss eno poglavje iz učbenika.',
  'Bot, ki ob polnoči vpraša: si se res učil?',
  'Skupni koledar testov, ki ga razred ureja sam.',
  'AI nasprotnik, ki se uči iz tvojih napak.',
  'Discord bot za iskanje soigralcev brez toksičnosti.',
  'Zemljevid lokalnih koncertov z opomniki.',
];
const BOT_NAMES = ['BOSS TEST', 'NOČNE SOVE', 'UČBENIK.EXE', 'ZADNJA MINUTA', 'SEME 42', 'TOKEN KLANEC', 'KROMPIR D.O.O.', 'COLD START'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const chance = (p) => Math.random() < p;

function botStep(db, code) {
  const room = db.rooms[code];
  if (!room) return;
  const bots = db.players.filter((p) => p.room === code && p.bot);
  const t = new Date().toISOString();
  for (const b of bots) {
    if (room.phase === 'problems') {
      const mine = db.problems.filter((p) => p.room === code && p.author === b.id).length;
      if (mine < 2 && chance(0.25)) {
        const [cat, body] = pick(BOT_PROBLEMS);
        db.problems.push({ id: uuid(), room: code, author: b.id, cat, body, created_at: t });
      }
      const others = db.problems.filter((p) => p.room === code && p.author !== b.id);
      if (others.length && chance(0.5)) {
        const p = pick(others);
        if (!db.problem_votes.find((v) => v.problem_id === p.id && v.voter === b.id)) db.problem_votes.push({ room: code, problem_id: p.id, voter: b.id });
      }
    } else if (room.phase === 'ideas') {
      const mine = db.ideas.filter((p) => p.room === code && p.author === b.id).length;
      if (mine < 1 && chance(0.3)) {
        const probs = db.problems.filter((p) => p.room === code);
        db.ideas.push({ id: uuid(), room: code, author: b.id, problem_id: probs.length ? pick(probs).id : null, body: pick(BOT_IDEAS), created_at: t });
      }
      const votes = db.idea_votes.filter((v) => v.room === code && v.voter === b.id);
      const others = db.ideas.filter((p) => p.room === code && p.author !== b.id);
      if (votes.length < 5 && others.length && chance(0.4)) {
        const p = pick(others);
        if (!votes.find((v) => v.idea_id === p.id)) db.idea_votes.push({ room: code, idea_id: p.id, voter: b.id });
      }
    } else if (room.phase === 'quiz') {
      const q = QUESTIONS[room.step];
      if (q && b.answers[q.id] == null && chance(0.35)) {
        // ambicija malo bolj realistična
        b.answers[q.id] = q.id === 'ambition' ? pick([0, 0, 1, 1, 1, 2]) : q.id === 'slacker' ? pick([0, 1, 1, 2, 3]) : Math.floor(Math.random() * q.o.length);
      }
    } else if (room.phase === 'bids') {
      if (!Object.keys(b.bids).length && chance(0.3)) {
        let left = 100;
        const bids = {};
        const favs = [pick(GENRES), pick(GENRES), pick(GENRES)];
        while (left > 0) { const g = pick(favs).id; bids[g] = (bids[g] || 0) + 5; left -= 5; }
        b.bids = bids;
      }
    } else if (room.phase === 'g_ideas' || room.phase === 'g_name') {
      if (!b.group_no) continue;
      const kind = room.phase === 'g_ideas' ? 'idea' : 'name';
      const limit = kind === 'idea' ? 3 : 2;
      const mine = db.group_items.filter((i) => i.room === code && i.author === b.id && i.kind === kind).length;
      if (mine < 2 && chance(0.25)) db.group_items.push({ id: uuid(), room: code, group_no: b.group_no, kind, author: b.id, body: pick(kind === 'idea' ? BOT_GROUP_IDEAS : BOT_NAMES), created_at: t });
      const items = db.group_items.filter((i) => i.room === code && i.group_no === b.group_no && i.kind === kind);
      const myVotes = db.group_votes.filter((v) => v.voter === b.id && items.some((i) => i.id === v.item_id));
      if (items.length && myVotes.length < limit && chance(0.35)) {
        const it = pick(items);
        if (!myVotes.find((v) => v.item_id === it.id)) db.group_votes.push({ room: code, item_id: it.id, group_no: b.group_no, voter: b.id });
      }
    }
  }
}

export { CATS };
