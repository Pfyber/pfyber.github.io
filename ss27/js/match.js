// Ujemanje v skupine po 3 (ostanek v skupine po 4).
// Ambicija je trd filter: »varčni« in »full send« nikoli nista skupaj.

import { GENRES, short } from './content.js';

const RHYTHM_CHIP = ['JUTRANJE PTICE', 'POPOLDANSKA EKIPA', 'NOČNE SOVE', 'RABITE BRCO'];

export function ambitionOf(a = {}) {
  let base = Number.isInteger(a.ambition) ? a.ambition : 1;
  // Iskreni skriti signali: če se ne ujemajo, velja nižja ambicija.
  if (a.slacker === 3) base = 0;
  if (a.solo === 3) base = Math.min(base, 1);
  if (a.ai === 3) base = Math.min(base, 1);
  let score = base;
  score += 0.1 * (Number.isInteger(a.users) ? a.users : 1);
  if (a.chat === 0) score += 0.05;
  if (a.chat === 3) score -= 0.05;
  if (a.deadline === 0) score += 0.05;
  if (a.deadline === 3) score -= 0.05;
  return { bucket: base, score };
}

function jaccard(A, B) {
  if (!A.size && !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (const g of GENRES) {
    const x = +a[g.id] || 0, y = +b[g.id] || 0;
    dot += x * y; na += x * x; nb += y * y;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

const MAX_SIM = 11;

function makeSim(P) {
  const n = P.length;
  const M = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = P[i], b = P[j];
      let s = 3 * jaccard(a.probs, b.probs) + 3 * jaccard(a.ideas, b.ideas) + 3 * cosine(a.bids, b.bids);
      if (a.ans.rhythm != null && a.ans.rhythm === b.ans.rhythm) s += 1;
      if (a.ans.chat != null && b.ans.chat != null && Math.abs(a.ans.chat - b.ans.chat) <= 1) s += 0.5;
      if (a.ans.ai != null && a.ans.ai === b.ans.ai) s += 0.5;
      M[i][j] = M[j][i] = s;
    }
  }
  return M;
}

function groupScore(idx, P, M) {
  let s = 0;
  for (let i = 0; i < idx.length; i++) for (let j = i + 1; j < idx.length; j++) s += M[idx[i]][idx[j]];
  const roles = idx.map((k) => P[k].ans.role).filter((r) => r != null);
  s += new Set(roles).size * 0.8;
  const talkers = roles.filter((r) => r === 2).length;
  if (talkers > 1) s -= 0.6 * (talkers - 1);
  if (roles.length >= 2 && !roles.includes(0)) s -= 0.4; // nihče ne kodira
  return s;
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

// Razdeli eno vedro (indeksi v P) v skupine z lokalnim iskanjem.
function partition(bucket, P, M, restarts = 40) {
  const sizes = sizesFor(bucket.length);
  if (sizes.length <= 1) return [bucket.slice()];
  let best = null, bestScore = -Infinity;
  for (let r = 0; r < restarts; r++) {
    const order = shuffle(bucket.slice());
    const groups = [];
    let k = 0;
    for (const s of sizes) { groups.push(order.slice(k, k + s)); k += s; }
    let scores = groups.map((g) => groupScore(g, P, M));
    let improved = true, passes = 0;
    while (improved && passes++ < 60) {
      improved = false;
      for (let a = 0; a < groups.length; a++) {
        for (let b = a + 1; b < groups.length; b++) {
          for (let i = 0; i < groups[a].length; i++) {
            for (let j = 0; j < groups[b].length; j++) {
              const ga = groups[a].slice(), gb = groups[b].slice();
              [ga[i], gb[j]] = [gb[j], ga[i]];
              const sa = groupScore(ga, P, M), sb = groupScore(gb, P, M);
              if (sa + sb > scores[a] + scores[b] + 1e-9) {
                groups[a] = ga; groups[b] = gb; scores[a] = sa; scores[b] = sb;
                improved = true;
              }
            }
          }
        }
      }
    }
    const total = scores.reduce((x, y) => x + y, 0);
    if (total > bestScore) { bestScore = total; best = groups; }
  }
  return best;
}

// Premakni ljudi med vedri, da je vsako vedro razdeljivo na 3 in 4.
// Navzdol (npr. solidno → varčno) je poceni, navzgor drago.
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
      const pick = lowest ? b[from].shift() : b[from].pop();
      b[to].push(pick);
      b[to].sort((x, y) => P[x].score - P[y].score);
    }
  };
  const { t01, t12 } = best;
  // vrstni red: najprej premiki, ki polnijo srednje vedro
  if (t12 < 0) move(2, 1, -t12, true);
  if (t01 > 0) move(0, 1, t01, false);
  if (t01 < 0) move(1, 0, -t01, true);
  if (t12 > 0) move(1, 2, t12, false);
  return b;
}

function describe(idx, P, M, ctx) {
  const mem = idx.map((k) => P[k]);
  const size = mem.length;
  const chips = [];
  let why = [];

  // skupni problemi
  const counts = new Map();
  for (const p of mem) for (const id of p.probs) counts.set(id, (counts.get(id) || 0) + 1);
  const sharedAll = [...counts].filter(([, c]) => c === size).map(([id]) => id);
  const sharedTwo = [...counts].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const pText = (id) => ctx.problems.get(id)?.body?.replace(/[.!?\s]+$/, '');
  if (sharedAll.length && pText(sharedAll[0])) {
    chips.push('VSI: ' + short(pText(sharedAll[0]), 22).toUpperCase());
    why.push(`Vsi ste glasovali za problem »${short(pText(sharedAll[0]), 70)}«.`);
  } else if (sharedTwo.length && pText(sharedTwo[0])) {
    chips.push('VEČINA: ' + short(pText(sharedTwo[0]), 20).toUpperCase());
    why.push(`Večina vas je glasovala za problem »${short(pText(sharedTwo[0]), 70)}«.`);
  }

  // žanri
  const sum = {};
  for (const p of mem) for (const g of GENRES) sum[g.id] = (sum[g.id] || 0) + (+p.bids[g.id] || 0);
  const top = GENRES.filter((g) => sum[g.id] > 0).sort((a, b) => sum[b.id] - sum[a.id]).slice(0, 2);
  if (top.length) {
    chips.push(top.map((g) => g.short).join(' + '));
    const coins = top.reduce((s, g) => s + sum[g.id], 0);
    const lbl = (g) => (g.id === 'ai' ? 'AI' : g.label.toLowerCase());
    why.push(top.length === 2
      ? `Vaša najmočnejša žanra sta ${lbl(top[0])} in ${lbl(top[1])} (skupaj ${coins} kovancev).`
      : `Vaš najmočnejši žanr je ${lbl(top[0])} (${coins} kovancev).`);
  }

  // ritem
  const rh = mem.map((p) => p.ans.rhythm);
  if (rh.every((r) => r != null && r === rh[0])) chips.push(RHYTHM_CHIP[rh[0]]);

  const roles = mem.map((p) => p.ans.role).filter((r) => r != null);
  if (new Set(roles).size >= Math.min(3, size)) why.push('Vloge se dopolnjujejo.');
  if (!why.length) why.push('Algoritem pravi, da vas veže več, kot si mislite.');

  // opozorilo
  const all = (key, v) => mem.every((p) => p.ans[key] === v);
  const any = (key, v) => mem.some((p) => p.ans[key] === v);
  const cnt = (key, v) => mem.filter((p) => p.ans[key] === v).length;
  let warn = 'Brez opozoril. Sumljivo.';
  if (all('rhythm', 2)) warn = 'Vsi ste nočne sove. Nekdo naj nastavi budilko za oddajo.';
  else if (roles.length >= 2 && !roles.includes(0)) warn = 'Nihče ni izbral kode. AI bo imel polne roke dela.';
  else if (cnt('role', 2) >= 2) warn = 'Več govornikov, en mikrofon. Dogovorite se prej.';
  else if (any('chat', 3)) warn = 'Nekdo ima klepet utišan od 2023. Odklenite ga.';
  else if (all('ai', 0)) warn = 'Vsi kopirate in molite. Preberite vsaj komentarje.';
  else if (all('slacker', 0)) warn = 'Vsi bi delali namesto drugih. Nihče ne bo počival.';
  else if (all('mascot', 2)) warn = 'Vsi hočete krompir za maskoto. To je usoda.';
  else if (any('deadline', 3) && any('deadline', 0)) warn = 'Eden bi promptal do treh, drugi gre spat. Zanimivo bo.';

  // ujemanje v %
  let pair = 0, pairs = 0;
  for (let i = 0; i < idx.length; i++) for (let j = i + 1; j < idx.length; j++) { pair += M[idx[i]][idx[j]]; pairs++; }
  const avg = pairs ? pair / pairs : 0;
  const match = Math.max(55, Math.min(99, Math.round(55 + 44 * avg / (MAX_SIM * 0.55))));

  return { chips: chips.slice(0, 3), why: why.join(' '), warn, match };
}

/**
 * players: [{ id, answers, bids }]
 * likes: { problems: Map(id → Set), ideas: Map(id → Set) }  (avtorstvo šteje kot všeček)
 * ctx: { problems: Map(problemId → {body}) }
 * vrne [{ no, members, ambition, info }]
 */
export function matchGroups(players, likes, ctx) {
  const P = players.map((p) => {
    const ans = p.answers || {};
    const { bucket, score } = ambitionOf(ans);
    return {
      id: p.id, ans, bucket, score,
      bids: p.bids || {},
      probs: likes.problems.get(p.id) || new Set(),
      ideas: likes.ideas.get(p.id) || new Set(),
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
    balanced.forEach((b, level) => {
      if (b.length) for (const g of partition(b, P, M)) parts.push({ idx: g, level });
    });
  } else {
    // premalo ljudi za filter: vsi skupaj
    const all = P.map((_, i) => i);
    parts = partition(all, P, M).map((g) => ({ idx: g, level: Math.round(g.reduce((s, k) => s + P[k].bucket, 0) / g.length) }));
  }

  const numbers = shuffle(parts.map((_, i) => i + 1));
  return parts
    .map((g, i) => ({
      no: numbers[i],
      members: g.idx.map((k) => P[k].id),
      ambition: g.level,
      info: describe(g.idx, P, M, ctx),
    }))
    .sort((a, b) => a.no - b.no);
}
