// Ujemanje v skupine po 3 (ostanek v skupine po 4) po skupnih strasteh.
// Ambicija je trd filter: »varčni« in »full send« nikoli nista skupaj.
// Brez vlog: skupaj gredo ljudje, ki jih zanimajo iste scene, isti problemi in iste ideje.

import { sceneById, short } from './content.js?v=2';

const RHYTHM_CHIP = ['JUTRANJE PTICE', 'POPOLDANSKA EKIPA', 'NOČNE SOVE', 'RABITE BRCO'];

export function ambitionOf(a = {}) {
  let base = Number.isInteger(a.ambition) ? a.ambition : 1;
  if (a.slacker === 3) base = 0; // iskreno priznanje šteje več kot želja
  let score = base;
  if (a.chat === 0) score += 0.05;
  if (a.chat === 3) score -= 0.05;
  if (a.deadline === 0) score += 0.05;
  if (a.deadline === 3) score -= 0.05;
  if (a.slacker === 0 || a.slacker === 1) score += 0.03;
  return { bucket: base, score };
}

function jaccard(A, B) {
  if (!A.size && !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}
function cosineMap(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (const [k, x] of a) { na += x * x; const y = b.get(k); if (y) dot += x * y; }
  for (const [, y] of b) nb += y * y;
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

const MAX_SIM = 3 + 3 + 4 + 1 + 0.5 + 0.5;

function makeSim(P) {
  const n = P.length;
  const M = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = P[i], b = P[j];
      let s = 3 * jaccard(a.scenes, b.scenes) + 3 * jaccard(a.probs, b.probs) + 4 * cosineMap(a.ideas, b.ideas);
      if (a.ans.rhythm != null && a.ans.rhythm === b.ans.rhythm) s += 1;
      if (a.ans.chat != null && b.ans.chat != null && Math.abs(a.ans.chat - b.ans.chat) <= 1) s += 0.5;
      if (a.ans.deadline != null && a.ans.deadline === b.ans.deadline) s += 0.5;
      M[i][j] = M[j][i] = s;
    }
  }
  return M;
}

function groupScore(idx, M) {
  let s = 0;
  for (let i = 0; i < idx.length; i++) for (let j = i + 1; j < idx.length; j++) s += M[idx[i]][idx[j]];
  return s / (idx.length - 1); // normalizirano, da skupine po 4 ne dobijo prednosti
}

function sizesFor(m) {
  if (m === 0) return [];
  if (m < 3 || m === 5) return [m];
  const fours = m % 3;
  return [...Array(fours).fill(4), ...Array((m - 4 * fours) / 3).fill(3)];
}
const valid = (m) => m === 0 || (m >= 3 && m !== 5);

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function partition(bucket, M, restarts = 40) {
  const sizes = sizesFor(bucket.length);
  if (sizes.length <= 1) return [bucket.slice()];
  let best = null, bestScore = -Infinity;
  for (let r = 0; r < restarts; r++) {
    const order = shuffle(bucket.slice());
    const groups = [];
    let k = 0;
    for (const s of sizes) { groups.push(order.slice(k, k + s)); k += s; }
    const scores = groups.map((g) => groupScore(g, M));
    let improved = true, passes = 0;
    while (improved && passes++ < 60) {
      improved = false;
      for (let a = 0; a < groups.length; a++) {
        for (let b = a + 1; b < groups.length; b++) {
          for (let i = 0; i < groups[a].length; i++) {
            for (let j = 0; j < groups[b].length; j++) {
              const ga = groups[a].slice(), gb = groups[b].slice();
              [ga[i], gb[j]] = [gb[j], ga[i]];
              const sa = groupScore(ga, M), sb = groupScore(gb, M);
              if (sa + sb > scores[a] + scores[b] + 1e-9) {
                groups[a] = ga; groups[b] = gb; scores[a] = sa; scores[b] = sb;
                improved = true;
              }
            }
          }
        }
      }
    }
    // malo kaznuj najslabšo skupino, da nihče ne ostane brez para
    const total = scores.reduce((x, y) => x + y, 0) + 0.5 * Math.min(...scores);
    if (total > bestScore) { bestScore = total; best = groups; }
  }
  return best;
}

function balanceBuckets(buckets, P) {
  const [n0, n1, n2] = buckets.map((b) => b.length);
  let best = null;
  for (let t01 = -n1; t01 <= n0; t01++) {
    for (let t12 = -n2; t12 <= n1; t12++) {
      const m0 = n0 - t01, m1 = n1 + t01 - t12, m2 = n2 + t12;
      if (m1 < 0 || !valid(m0) || !valid(m1) || !valid(m2)) continue;
      const cost = (t01 > 0 ? 3 * t01 : -t01) + (t12 > 0 ? 3 * t12 : -t12);
      if (!best || cost < best.cost) best = { cost, t01, t12 };
    }
  }
  if (!best) return null;
  const b = buckets.map((x) => x.slice().sort((i, j) => P[i].score - P[j].score));
  const move = (from, to, k, lowest) => {
    for (let i = 0; i < k; i++) {
      b[to].push(lowest ? b[from].shift() : b[from].pop());
      b[to].sort((x, y) => P[x].score - P[y].score);
    }
  };
  const { t01, t12 } = best;
  if (t12 < 0) move(2, 1, -t12, true);
  if (t01 > 0) move(0, 1, t01, false);
  if (t01 < 0) move(1, 0, -t01, true);
  if (t12 > 0) move(1, 2, t12, false);
  return b;
}

const clean = (s) => String(s || '').replace(/[.!?\s]+$/, '');

function describe(idx, P, M, ctx) {
  const mem = idx.map((k) => P[k]);
  const size = mem.length;
  const chips = [];
  const why = [];

  // scene
  const sc = new Map();
  for (const p of mem) for (const s of p.scenes) sc.set(s, (sc.get(s) || 0) + 1);
  const sharedScenes = [...sc].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).map(([s]) => s);
  if (sharedScenes.length) {
    chips.push(sharedScenes.slice(0, 2).map((s) => (sceneById[s]?.label || s).toUpperCase()).join(' + '));
    const all = sharedScenes.filter((s) => sc.get(s) === size);
    why.push(all.length
      ? `Vsi ste v sceni ${all.map((s) => sceneById[s]?.label || s).join(' in ')}.`
      : `Večino vas veže scena ${sceneById[sharedScenes[0]]?.label || sharedScenes[0]}.`);
  }

  // problemi
  const pc = new Map();
  for (const p of mem) for (const id of p.probs) pc.set(id, (pc.get(id) || 0) + 1);
  const topP = [...pc].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1])[0];
  if (topP && ctx.problems.get(topP[0])) {
    const body = clean(ctx.problems.get(topP[0]).body);
    chips.push('BOLI: ' + short(body, 22).toUpperCase());
    why.push(`${topP[1] === size ? 'Vse' : 'Večino'} vas jezi isto: »${short(body, 70)}«.`);
  }

  // ideje, v katere ste vložili
  const ic = new Map();
  for (const p of mem) for (const [id, amt] of p.ideas) ic.set(id, (ic.get(id) || 0) + amt);
  const shared = [...ic].filter(([id]) => mem.filter((p) => p.ideas.has(id)).length >= 2).sort((a, b) => b[1] - a[1]);
  if (shared.length && ctx.ideas.get(shared[0][0])) {
    chips.push('VLAGATE V: ' + short(clean(ctx.ideas.get(shared[0][0]).body), 18).toUpperCase());
    why.push(`Skupaj ste vložili ${shared[0][1]} € v isto idejo.`);
  }

  const rh = mem.map((p) => p.ans.rhythm);
  if (rh.every((r) => r != null && r === rh[0])) chips.push(RHYTHM_CHIP[rh[0]]);
  if (!why.length) why.push('Algoritem pravi, da vas veže več, kot si mislite.');

  const all = (key, v) => mem.every((p) => p.ans[key] === v);
  const any = (key, v) => mem.some((p) => p.ans[key] === v);
  let warn = 'Brez opozoril. Sumljivo.';
  if (all('rhythm', 2)) warn = 'Vsi ste nočne sove. Nekdo naj nastavi budilko za oddajo.';
  else if (any('chat', 3)) warn = 'Nekdo ima klepet utišan od 2023. Odklenite ga.';
  else if (all('deadline', 0)) warn = 'Vsi bi promptali do treh zjutraj. Tokeni bodo trpeli.';
  else if (all('slacker', 0)) warn = 'Vsi bi delali namesto drugih. Nihče ne bo počival.';
  else if (all('mascot', 2)) warn = 'Vsi hočete krompir za maskoto. To je usoda.';
  else if (any('deadline', 3) && any('deadline', 0)) warn = 'Eden bi promptal do treh, drugi gre spat. Zanimivo bo.';
  else if (any('chat', 2)) warn = 'Nekdo prebere in ne odgovori. Vemo, kdo si.';

  let pair = 0, pairs = 0;
  for (let i = 0; i < idx.length; i++) for (let j = i + 1; j < idx.length; j++) { pair += M[idx[i]][idx[j]]; pairs++; }
  const avg = pairs ? pair / pairs : 0;
  const match = Math.max(55, Math.min(99, Math.round(55 + 44 * avg / (MAX_SIM * 0.5))));

  return { chips: chips.slice(0, 3), why: why.join(' '), warn, match, scenes: sharedScenes.slice(0, 3) };
}

/**
 * players: [{ id, answers, scenes }]
 * likes: { problems: Map(uid → Set(problemId)), ideas: Map(uid → Map(ideaId → €)) }
 * ctx: { problems: Map(id → {body}), ideas: Map(id → {body}) }
 */
export function matchGroups(players, likes, ctx) {
  const P = players.map((p) => {
    const ans = p.answers || {};
    const { bucket, score } = ambitionOf(ans);
    return {
      id: p.id, ans, bucket, score,
      scenes: new Set(p.scenes || []),
      probs: likes.problems.get(p.id) || new Set(),
      ideas: likes.ideas.get(p.id) || new Map(),
    };
  });
  if (!P.length) return [];
  const M = makeSim(P);

  let parts;
  const buckets = [[], [], []];
  P.forEach((p, i) => buckets[Math.max(0, Math.min(2, p.bucket))].push(i));
  const balanced = balanceBuckets(buckets, P);
  if (balanced) {
    parts = [];
    balanced.forEach((b, level) => { if (b.length) for (const g of partition(b, M)) parts.push({ idx: g, level }); });
  } else {
    parts = partition(P.map((_, i) => i), M).map((g) => ({ idx: g, level: Math.round(g.reduce((s, k) => s + P[k].bucket, 0) / g.length) }));
  }

  const numbers = shuffle(parts.map((_, i) => i + 1));
  return parts
    .map((g, i) => ({ no: numbers[i], members: g.idx.map((k) => P[k].id), ambition: g.level, info: describe(g.idx, P, M, ctx) }))
    .sort((a, b) => a.no - b.no);
}

// Kratek seznam idej za skupino: v kar so člani največ vložili (+ njihove lastne ideje).
export function shortlistFor(members, players, ideas, n = 5) {
  const set = new Set(members);
  const score = new Map();
  for (const p of players) {
    if (!set.has(p.id)) continue;
    for (const [id, amt] of Object.entries(p.invest || {})) score.set(id, (score.get(id) || 0) + amt);
  }
  for (const i of ideas) if (set.has(i.author) && i.kind !== 'worst') score.set(i.id, (score.get(i.id) || 0) + 150);
  const byId = new Map(ideas.map((i) => [i.id, i]));
  return [...score].filter(([id]) => byId.get(id) && byId.get(id).kind !== 'worst')
    .sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => byId.get(id));
}
