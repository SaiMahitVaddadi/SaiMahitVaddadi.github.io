// A small atom mapper for reactions typed without map numbers, so the arrows can be tried
// without a server. It looks for the pairing of heavy atoms that changes the fewest bonds
// (hydrogens that move count too), by branch and bound. That is a rule of thumb, not one of the
// trained mappers the benchmark page grades: it is reported as "simplest map, not checked", and
// when several different answers tie, the page says so.
import { readSide, splitReaction, ArrowError } from './arrows.js';

const LIMIT = 40, MS = 1500;

function graph(S) {
  // heavy atoms only; hydrogens become counts
  const heavy = S.atoms.filter((a) => a.el !== 'H'), idx = new Map(heavy.map((a, i) => [a.i, i]));
  const h = heavy.map((a) => a.imp), n = heavy.length;
  const W = Array.from({ length: n }, () => new Float64Array(n)), nb = heavy.map(() => []);
  let freeH = S.atoms.filter((a) => a.el === 'H').length;
  for (const b of S.bonds) {
    const x = idx.get(b.a), y = idx.get(b.b);
    if (x !== undefined && y !== undefined) { const o = b.aromatic ? 1.5 : b.order; W[x][y] = W[y][x] = o; nb[x].push(y); nb[y].push(x); }
    else { const k = x ?? y; if (k !== undefined) { h[k]++; freeH--; } }
  }
  return { heavy, n, h, W, nb, freeH, el: heavy.map((a) => a.el), q: heavy.map((a) => a.charge), rad: heavy.map((a) => a.radical) };
}
export function counts(S) {
  const c = {}; let q = 0;
  for (const a of S.atoms) { c[a.el] = (c[a.el] || 0) + 1; if (a.imp) c.H = (c.H || 0) + a.imp; q += a.charge; }
  return { c, q };
}
export function balanceMessage(R, P) {
  const r = counts(R), p = counts(P), more = [], fewer = [];
  for (const e of new Set([...Object.keys(r.c), ...Object.keys(p.c)])) { const d = (r.c[e] || 0) - (p.c[e] || 0); if (d > 0) more.push(`${d} ${e}`); if (d < 0) fewer.push(`${-d} ${e}`); }
  if (!more.length && !fewer.length) return null;
  return 'The two sides do not balance: ' + [more.length ? `the products are missing ${more.join(', ')}` : '', fewer.length ? `the reactants are missing ${fewer.join(', ')}` : ''].filter(Boolean).join(' and ') + '. Add the missing species (for example water, HBr or [Na+]) and try again.';
}
// symmetry classes by repeated neighbourhood refinement, shared across the two sides
function classes(A, B) {
  let a = A.el.map((e, i) => `${e}${A.h[i]}${A.q[i]}${A.rad[i]}`), b = B.el.map((e, i) => `${e}${B.h[i]}${B.q[i]}${B.rad[i]}`);
  for (let r = 0; r < 8; r++) {
    const ref = (G, c) => c.map((x, i) => x + '(' + G.nb[i].map((j) => G.W[i][j] + c[j]).sort().join(',') + ')');
    const na = ref(A, a), nb = ref(B, b), ids = new Map();
    const id = (s) => { if (!ids.has(s)) ids.set(s, String(ids.size)); return ids.get(s); };
    const all = [...na, ...nb].sort(); all.forEach(id);
    a = na.map(id); b = nb.map(id);
  }
  return [a, b];
}
const pairCost = (x, y) => (x === y ? 0 : x === 0 || y === 0 ? 1 + 0.1 * (Math.max(x, y) - 1) : 0.3 * Math.abs(x - y));

export function mapSides(R, P, { ms = MS } = {}) {
  const A = graph(R), B = graph(P), n = A.n;
  if (n > LIMIT) throw new ArrowError(`Without map numbers this page handles up to ${LIMIT} atoms (not counting hydrogens). Add atom-map numbers for bigger reactions.`);
  const [ca, cb] = classes(A, B);
  const atomCost = (i, j) => 0.5 * Math.abs(A.h[i] - B.h[j]) + 0.1 * Math.abs(A.q[i] - B.q[j]) + 0.05 * Math.abs(A.rad[i] - B.rad[j]);
  // order the reactant atoms so each one touches those already placed
  const order = [], inO = new Set(), rarity = (i) => B.el.filter((e) => e === A.el[i]).length;
  while (order.length < n) {
    let best = -1, bs = -Infinity;
    for (let i = 0; i < n; i++) if (!inO.has(i)) { const t = A.nb[i].filter((j) => inO.has(j)).length; const s = t * 100 - rarity(i) + A.nb[i].length * 0.1; if (s > bs) { bs = s; best = i; } }
    order.push(best); inO.add(best);
  }
  const to = new Int32Array(n).fill(-1), used = new Uint8Array(n);
  let best = Infinity, sols = new Map(), nodes = 0, out = false; const t0 = Date.now();
  // changed bonds described by symmetry class, so equivalent atoms give one answer
  const signature = () => {
    const s = [], inv = new Int32Array(n); for (let i = 0; i < n; i++) inv[to[i]] = i;
    for (let i = 0; i < n; i++) { if (A.h[i] !== B.h[to[i]] || A.q[i] !== B.q[to[i]]) s.push(`h${ca[i]}>${cb[to[i]]}`); for (let j = i + 1; j < n; j++) if (A.W[i][j] !== B.W[to[i]][to[j]] && !(A.W[i][j] && B.W[to[i]][to[j]] && (A.W[i][j] === 1.5 || B.W[to[i]][to[j]] === 1.5))) s.push([`${ca[i]}>${cb[to[i]]}`, `${ca[j]}>${cb[to[j]]}`].sort().join('~') + A.W[i][j] + B.W[to[i]][to[j]]); }
    return s.sort().join('|');
  };
  const rec = (d, cost) => {
    if (out || cost > best + 1e-9) return;
    if ((++nodes & 1023) === 0 && Date.now() - t0 > ms) { out = true; return; }
    if (d === n) { if (cost < best - 1e-9) { best = cost; sols = new Map(); } const k = signature(); if (!sols.has(k) && sols.size < 50) sols.set(k, Array.from(to)); return; }
    const i = order[d], cand = [];
    for (let j = 0; j < n; j++) {
      if (used[j] || B.el[j] !== A.el[i]) continue;
      let c = atomCost(i, j);
      for (let e = 0; e < d; e++) { const k = order[e]; c += pairCost(A.W[i][k], B.W[j][to[k]]); }
      // look ahead: neighbours of i and j not placed yet cannot all match when their numbers differ
      let ra = 0, rb = 0; for (const k of A.nb[i]) if (to[k] < 0) ra++; for (const k of B.nb[j]) if (!used[k]) rb++;
      cand.push([c, j, 0.5 * Math.abs(ra - rb), ca[i] === cb[j] ? 0 : 1]);
    }
    cand.sort((x, y) => x[0] + x[2] - y[0] - y[2] || x[3] - y[3]);
    for (const [c, j, look] of cand) {
      if (cost + c + look > best + 1e-9) continue; // look is a valid bound: each unmatched bond is paid for by its two ends
      to[i] = j; used[j] = 1; rec(d + 1, cost + c); to[i] = -1; used[j] = 0;
    }
  };
  rec(0, 0);
  if (!sols.size) throw new ArrowError('No atom map was found in time. Add atom-map numbers to the reaction.');
  // when answers tie, start with the one that opens carbonyl C-O, C-N or C-halogen bonds: esters and
  // amides form and break there, not at the alkyl carbon
  const acyl = (i) => A.el[i] === 'C' && A.nb[i].some((k) => A.el[k] === 'O' && A.W[i][k] === 2);
  const opened = (m) => { let t = 0; for (let i = 0; i < n; i++) if (acyl(i)) for (const k of A.nb[i]) if (A.el[k] !== 'C' && A.W[i][k] === 1 && !B.W[m[i]][m[k]]) t++; return t; };
  const maps = [...sols.values()].map((m) => [opened(m), m]).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
  return { A, B, maps, cost: best, finished: !out, ms: Date.now() - t0 };
}

// write map numbers into the SMILES the visitor typed: RDKit keeps atoms in the order they were typed
export function writeMaps(smi, side, number) {
  let i = -1;
  const text = smi.replace(/\[[^\]]*\]|Br|Cl|[BCNOPSFI]|[bcnops]/g, (t) => {
    i++;
    const a = side.atoms[i], k = number.get(i);
    if (!a || !k) return t;
    if (t[0] === '[') return t.replace(/:\d+\]$/, ']').replace(/\]$/, `:${k}]`);
    return `[${t}${a.imp ? 'H' + (a.imp > 1 ? a.imp : '') : ''}:${k}]`;
  });
  return text;
}

// smiles without (complete) maps -> {smiles, ties, finished}
export function autoMap(RD, smiles, opt) {
  const p = splitReaction(smiles);
  const strip = (s) => s.replace(/:\d+\]/g, ']');
  const rs = strip(p.reactants), ps = strip(p.products);
  const R = readSide(RD, rs, 'reactants'), P = readSide(RD, ps, 'products');
  const msg = balanceMessage(R, P);
  if (msg) throw new ArrowError(msg);
  const m = mapSides(R, P, opt);
  const nr = new Map(), np = new Map();
  m.maps[0].forEach((j, i) => { nr.set(m.A.heavy[i].i, i + 1); np.set(m.B.heavy[j].i, i + 1); });
  return { smiles: `${writeMaps(rs, R, nr)}>${p.agents}>${writeMaps(ps, P, np)}`, ties: m.maps.length, finished: m.finished, ms: m.ms };
}
// fully mapped = every heavy atom on both sides carries a number
export function isMapped(RD, smiles) {
  const p = splitReaction(smiles);
  return [[p.reactants, 'reactants'], [p.products, 'products']].every(([s, w]) => readSide(RD, s, w).atoms.every((a) => a.el === 'H' || a.map));
}
