// Curved arrows for a reaction the visitor types, worked out in the browser.
//
// The full app does this in Python; a static page has no Python, so this file does the same
// bookkeeping on top of RDKit.js. Input: a reaction SMILES in which every heavy atom has an
// atom-map number (js/automap.js supplies the numbers when the visitor did not). Output: the
// JSON the Mechanism section already draws ({mode, reactants, products, changes, arrows, ...}).
//
//   1. read both sides with explicit hydrogens; unmapped hydrogens are numbered jointly, so
//      only the ones that really move show up as changes
//   2. choose Kekulé forms that agree across the arrow, so an untouched ring is not a change
//   3. compare bonds, charges, lone pairs and unpaired electrons
//   4. every place that loses electrons is matched to a touching place that gains them
//
// The result is electron bookkeeping of the net change, not a checked mechanism.

const EL = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe'.split(' ');
const OUTER = { H: 1, B: 3, C: 4, N: 5, O: 6, F: 7, Al: 3, Si: 4, P: 5, S: 6, Cl: 7, Ge: 4, As: 5, Se: 6, Br: 7, Sn: 4, Sb: 5, Te: 6, I: 7, Li: 1, Na: 1, K: 1, Mg: 2, Ca: 2, Zn: 2 };
const MAX_HEAVY = 80;
const bk = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
export class ArrowError extends Error {}

// ------------------------------------------------------------------ reading
export function splitReaction(smi) {
  const t = String(smi).trim().split(/\s+/)[0].replace('<=>', '>>');
  const p = t.split('>');
  if (p.length !== 3 || !p[0] || !p[2]) throw new ArrowError('Write the reaction as reactants>>products, with something on both sides.');
  return { reactants: p[0], agents: p[1], products: p[2] };
}

export function readSide(RD, smi, which) {
  const m = RD.get_mol(smi, JSON.stringify({ removeHs: false }));
  if (!m || !m.is_valid()) { if (m) m.delete(); throw new ArrowError(`RDKit could not read the ${which}. Check brackets, ring closures and charges.`); }
  try {
    const j = JSON.parse(m.get_json()), M = j.molecules[0], da = j.defaults.atom, db = j.defaults.bond;
    const ext = (M.extensions || []).find((e) => e.name === 'rdkitRepresentation') || {};
    const arom = new Set(ext.aromaticBonds || []);
    const maps = [];
    for (const l of m.get_v3Kmolblock().split('\n')) {
      const x = l.match(/^M {2}V30 (\d+) (\S+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (\d+)/);
      if (x && maps.length < M.atoms.length) maps.push(+x[6]);
    }
    const atoms = M.atoms.map((a, i) => { const z = a.z ?? da.z; return { i, map: maps[i] || 0, el: EL[z - 1] || '?', charge: a.chg ?? da.chg, radical: a.nRad ?? da.nRad, imp: a.impHs ?? da.impHs, iso: a.isotope ?? da.isotope }; });
    const bonds = (M.bonds || []).map((b, i) => ({ a: b.atoms[0], b: b.atoms[1], order: b.bo ?? db.bo, aromatic: arom.has(i) }));
    return { atoms, bonds };
  } finally { m.delete(); }
}

// one side as Maps keyed by map number, every hydrogen an atom of its own; unmapped H get key null for now
function explicitSide(side, which) {
  const key = [], atoms = [], bonds = [];
  const seen = new Set();
  for (const a of side.atoms) {
    if (a.el !== 'H' && !a.map) throw new ArrowError(`Not every atom has a map number: ${a.el} in the ${which} has none.`);
    if (a.map && seen.has(a.map)) throw new ArrowError(`Map number ${a.map} is used twice in the ${which}.`);
    if (a.map) seen.add(a.map);
    key.push(atoms.length); atoms.push({ ...a });
  }
  side.bonds.forEach((b) => bonds.push({ a: key[b.a], b: key[b.b], order: b.order, aromatic: b.aromatic }));
  side.atoms.forEach((a, i) => { for (let k = 0; k < a.imp; k++) { bonds.push({ a: key[i], b: atoms.length, order: 1, aromatic: false }); atoms.push({ map: 0, el: 'H', charge: 0, radical: 0, iso: 0 }); } });
  return { atoms, bonds };
}

// ------------------------------------------------------------------ hydrogens numbered jointly
function permutations(n) {
  if (n === 0) return [[]];
  const out = [];
  for (const p of permutations(n - 1)) for (let i = 0; i <= p.length; i++) out.push([...p.slice(0, i), n - 1, ...p.slice(i)]);
  return out;
}
function numberHydrogens(R, P) {
  let next = Math.max(0, ...R.atoms.map((a) => a.map), ...P.atoms.map((a) => a.map)) + 1;
  const mappedR = new Set(R.atoms.map((a) => a.map)), mappedP = new Set(P.atoms.map((a) => a.map));
  // where each unmapped H sits: the map number of its heavy (or mapped) neighbour, 0 when it has none
  const sites = (S) => {
    const nb = new Map();
    S.bonds.forEach((b) => { nb.set(b.a, b.b); nb.set(b.b, b.a); });
    const nbH = (i) => { for (const b of S.bonds) { if (b.a === i) return b.b; if (b.b === i) return b.a; } return null; };
    const out = [];
    S.atoms.forEach((a, i) => { if (a.el !== 'H' || a.map) return; const n = nbH(i); out.push({ i, site: n != null ? S.atoms[n].map : 0, iso: a.iso || 0, q: a.charge }); });
    return out;
  };
  // a mapped H missing from the other side is a mistake in the input, not a moving atom
  for (const [S, other, w] of [[R, mappedP, 'products'], [P, mappedR, 'reactants']]) {
    for (const a of S.atoms) if (a.map && !other.has(a.map) && a.el !== 'H') throw new ArrowError(`Atom ${a.el}${a.map} is missing from the ${w}. Both sides need the same atoms; add the missing species.`);
  }
  const sr = sites(R), sp = sites(P);
  // H mapped on one side only: hand the number to the other side's pool
  const loneR = R.atoms.filter((a) => a.el === 'H' && a.map && !mappedP.has(a.map)), loneP = P.atoms.filter((a) => a.el === 'H' && a.map && !mappedR.has(a.map));
  const siteOf = (S, a) => { const i = S.atoms.indexOf(a); for (const b of S.bonds) { if (b.a === i) return S.atoms[b.b].map; if (b.b === i) return S.atoms[b.a].map; } return 0; };
  loneR.forEach((a) => sr.push({ i: R.atoms.indexOf(a), site: siteOf(R, a), iso: a.iso || 0, q: a.charge, map: a.map }));
  loneP.forEach((a) => sp.push({ i: P.atoms.indexOf(a), site: siteOf(P, a), iso: a.iso || 0, q: a.charge, map: a.map }));
  if (sr.length !== sp.length) {
    const d = sr.length - sp.length;
    throw new ArrowError(`The two sides do not have the same number of hydrogens (${Math.abs(d)} ${d > 0 ? 'more in the reactants' : 'more in the products'}). Write every species, including water, H2, acids and [H+].`);
  }
  const give = (x, y) => { const n = x.map || y.map || next++; R.atoms[x.i].map = n; P.atoms[y.i].map = n; };
  const donors = [], pool = [...sp], still = [];
  for (const x of sr) {
    const k = pool.findIndex((y) => y.site === x.site && y.iso === x.iso && y.q === x.q);
    if (k >= 0) { still.push([x, pool[k]]); pool.splice(k, 1); } else donors.push(x);
  }
  let guessed = false;
  if (donors.length) {
    guessed = donors.length > 1;
    const g = distances(R), dist = (a, b) => (a && b ? g(a, b) : Infinity);
    const base = changedPairs(R, P);
    let best = null;
    const score = (perm) => {
      const edges = [...base]; let loose = 0, far = 0;
      perm.forEach((j, i) => { const a = donors[i], b = pool[j]; const h = 'h' + i; if (a.site) edges.push([a.site, h]); if (b.site) edges.push([b.site, h]); const d = dist(a.site, b.site); if (!Number.isFinite(d)) loose++; else far += d; if (a.iso !== b.iso) loose += 100; });
      return [components(edges), loose, far];
    };
    const less = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
    if (donors.length <= 6) {
      for (const p of permutations(donors.length)) { const s = score(p); if (!best || less(s, best.s)) best = { s, p }; }
    } else {
      const left = pool.map((_, j) => j), p = [];
      donors.forEach((a) => { left.sort((x, y) => (a.iso !== pool[x].iso) - (a.iso !== pool[y].iso) || dist(a.site, pool[x].site) - dist(a.site, pool[y].site)); p.push(left.shift()); });
      best = { p };
    }
    best.p.forEach((j, i) => give(donors[i], pool[j]));
  }
  still.forEach(([x, y]) => give(x, y)); // last, so the hydrogens that move get the low numbers
  return guessed;
}
function distances(S) {
  const adj = new Map();
  S.bonds.forEach((b) => { const x = S.atoms[b.a].map, y = S.atoms[b.b].map; if (!x || !y) return; if (!adj.has(x)) adj.set(x, []); if (!adj.has(y)) adj.set(y, []); adj.get(x).push(y); adj.get(y).push(x); });
  const memo = new Map();
  return (a, b) => {
    if (!memo.has(a)) { const d = new Map([[a, 0]]), q = [a]; while (q.length) { const u = q.shift(); for (const v of adj.get(u) || []) if (!d.has(v)) { d.set(v, d.get(u) + 1); q.push(v); } } memo.set(a, d); }
    const x = memo.get(a).get(b); return x === undefined ? Infinity : x;
  };
}
function changedPairs(R, P) {
  const f = (S) => new Map(S.bonds.filter((b) => S.atoms[b.a].map && S.atoms[b.b].map).map((b) => [bk(S.atoms[b.a].map, S.atoms[b.b].map), b.order]));
  const r = f(R), p = f(P), out = [];
  for (const k of new Set([...r.keys(), ...p.keys()])) if (r.get(k) !== p.get(k)) out.push(k.split('-').map(Number));
  return out;
}
export function components(edges) {
  const up = new Map(), find = (x) => { while (up.get(x) !== x) x = up.get(x); return x; };
  edges.forEach(([a, b]) => { [a, b].forEach((x) => { if (!up.has(x)) up.set(x, x); }); up.set(find(a), find(b)); });
  return new Set([...up.keys()].map(find)).size;
}

// ------------------------------------------------------------------ Kekulé forms that agree
function orders(S) { return new Map(S.bonds.map((b) => [bk(S.atoms[b.a].map, S.atoms[b.b].map), b])); }
function alignKekule(R, P) {
  // flip alternating rings on either side while that lowers the number of bonds whose order differs
  const br = orders(R), bp = orders(P);
  const sides = [[br, bp], [bp, br]];
  for (let round = 0; round < 40; round++) {
    let best = null;
    for (const [mine, other] of sides) {
      const adj = new Map();
      for (const [k, b] of mine) if (b.aromatic) { const [x, y] = k.split('-').map(Number); for (const [u, v] of [[x, y], [y, x]]) { if (!adj.has(u)) adj.set(u, []); adj.get(u).push([v, k, b]); } }
      const gain = (k, b) => { const o = other.get(k); if (!o) return b.order === 2 ? 0.4 : -0.4; /* break or make single bonds where there is a choice */ const was = o.order !== b.order, now = o.order !== 3 - b.order; return was - now; };
      let steps = 0;
      const walk = (start, u, want, path, used, g) => {
        if (++steps > 20000 || path.length > 18) return;
        for (const [v, k, b] of adj.get(u)) {
          if (b.order !== want || path.some((p) => p[0] === k)) continue;
          const ng = g + gain(k, b);
          if (v === start) { if (path.length % 2 === 1 && path.length >= 3 && ng > 0 && (!best || ng > best.g)) best = { g: ng, bonds: [...path.map((p) => p[1]), b] }; continue; }
          if (used.has(v)) continue;
          used.add(v); walk(start, v, 3 - want, [...path, [k, b]], used, ng); used.delete(v);
        }
      };
      for (const [k, b] of mine) if (b.aromatic && b.order === 2 && gain(k, b) > 0) { const [x, y] = k.split('-').map(Number); walk(x, y, 1, [[k, b]], new Set([x, y]), gain(k, b)); }
      if (!best) for (const [k, b] of mine) if (b.aromatic && b.order === 2) { const [x, y] = k.split('-').map(Number); walk(x, y, 1, [[k, b]], new Set([x, y]), gain(k, b)); }
    }
    if (!best) return;
    best.bonds.forEach((b) => { b.order = 3 - b.order; });
  }
}

// ------------------------------------------------------------------ what changed
function electronsOf(S) {
  const val = new Map(S.atoms.map((a) => [a.map, 0]));
  S.bonds.forEach((b) => { const x = S.atoms[b.a].map, y = S.atoms[b.b].map; val.set(x, val.get(x) + b.order); val.set(y, val.get(y) + b.order); });
  const out = new Map();
  for (const a of S.atoms) {
    const o = OUTER[a.el];
    const lp = o === undefined ? 0 : Math.max(0, Math.floor((o - a.charge - val.get(a.map) - a.radical) / 2));
    out.set(a.map, { el: a.el, charge: a.charge, radical: a.radical, lp });
  }
  return out;
}
function diff(R, P) {
  const br = orders(R), bp = orders(P), er = electronsOf(R), ep = electronsOf(P);
  const c = { formed: [], broken: [], order: [], charge: [], radical: [], lone_pairs: [] };
  const keys = [...new Set([...br.keys(), ...bp.keys()])].map((k) => k.split('-').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [a, b] of keys) {
    const r = br.get(bk(a, b)), p = bp.get(bk(a, b));
    if (!r) c.formed.push([a, b, p.order]); else if (!p) c.broken.push([a, b, r.order]); else if (r.order !== p.order) c.order.push([a, b, r.order, p.order]);
  }
  for (const m of [...er.keys()].sort((a, b) => a - b)) {
    const r = er.get(m), p = ep.get(m);
    if (r.el !== p.el) throw new ArrowError(`Map number ${m} is ${r.el} on the left and ${p.el} on the right.`);
    if (r.charge !== p.charge) c.charge.push([m, r.charge, p.charge]);
    if (r.radical !== p.radical) c.radical.push([m, p.radical - r.radical]);
    if (r.lp !== p.lp) c.lone_pairs.push([m, r.lp, p.lp]);
  }
  return { c, er, ep };
}

// ------------------------------------------------------------------ arrows: sources matched to sinks
function hungarian(cost) {
  // minimum-cost assignment, square matrix
  const n = cost.length, u = new Array(n + 1).fill(0), v = new Array(n + 1).fill(0), p = new Array(n + 1).fill(0), way = new Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const minv = new Array(n + 1).fill(Infinity), used = new Array(n + 1).fill(false);
    do {
      used[j0] = true; const i0 = p[j0]; let d = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) if (!used[j]) { const cur = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (cur < minv[j]) { minv[j] = cur; way[j] = j0; } if (minv[j] < d) { d = minv[j]; j1 = j; } }
      for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += d; v[j] -= d; } else minv[j] -= d;
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const to = new Array(n); for (let j = 1; j <= n; j++) to[p[j] - 1] = j - 1; return to;
}
const NONE = 1e6;
// Pauling electronegativity: when a cycle of arrows could run either way round, electrons leave a
// bond through its more electronegative end, and a new bond is made by the more electronegative atom
const EN = { H: 2.2, B: 2.04, C: 2.55, N: 3.04, O: 3.44, F: 3.98, Si: 1.9, P: 2.19, S: 2.58, Cl: 3.16, Se: 2.55, Br: 2.96, I: 2.66, Li: 0.98, Na: 0.93, K: 0.82, Mg: 1.31, Al: 1.61, Zn: 1.65, Sn: 1.96 };
function matchArrows(c, el, radical) {
  const src = [], snk = [];
  const step = radical ? 1 : 2; // electrons per arrow
  const add = (list, n, x) => { for (let k = 0; k < n; k++) list.push({ ...x, end: x.bond ? x.bond[k % 2] : null }); };
  const bond = (a, b, d, isNew) => { const n = (Math.abs(d) * 2) / step; if (d < 0) add(src, n, { bond: [a, b] }); else add(snk, n, { bond: [a, b], isNew }); };
  c.broken.forEach(([a, b, o]) => bond(a, b, -o)); c.order.forEach(([a, b, r, p]) => bond(a, b, p - r, false)); c.formed.forEach(([a, b, o]) => bond(a, b, o, true));
  c.lone_pairs.forEach(([m, r, p]) => add(p > r ? snk : src, (Math.abs(p - r) * 2) / step, { atom: m, what: 'lp' }));
  c.radical.forEach(([m, d]) => add(d > 0 ? snk : src, Math.abs(d), { atom: m, what: 'rad' }));
  const en = (m) => EN[el(m)] ?? 2;
  const lean = ([a, b], at) => en(at === a ? b : a) - en(at); // below 0 when `at` is the greedier end
  const touch = (s, t) => {
    if (s.bond && t.bond) { const sh = s.bond.find((x) => t.bond.includes(x)); if (sh === undefined) return NONE; return radical ? (sh === s.end ? 0 : 1) + (sh === t.end ? 0 : 1) : 4 + lean(s.bond, sh) + lean(t.bond, sh); }
    if (s.bond) return s.bond.includes(t.atom) ? (radical ? (t.atom === s.end ? 0 : 1) : 2 + lean(s.bond, t.atom)) : NONE;
    if (t.bond) return t.bond.includes(s.atom) ? (radical ? (s.atom === t.end ? 0 : 1) : 2 + lean(t.bond, s.atom)) : NONE;
    return s.atom === t.atom ? 6 : NONE;
  };
  const n = Math.max(src.length, snk.length);
  if (!n) return { mode: radical ? 'radical' : 'polar', arrows: [], unmatched: 0 };
  const cost = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (src[i] && snk[j] ? touch(src[i], snk[j]) : NONE)));
  const to = hungarian(cost), arrows = [];
  let unmatched = 0;
  src.forEach((s, i) => {
    const t = snk[to[i]];
    if (!t || cost[i][to[i]] >= NONE) { unmatched++; return; }
    const from = s.bond ? { bond: s.bond } : { atom: s.atom, what: s.what };
    let dest;
    if (t.bond) {
      dest = { bond: t.bond, new: !!t.isNew };
      if (t.isNew) { const shared = s.bond ? t.bond.find((x) => s.bond.includes(x)) : s.atom; dest.toward = t.bond.find((x) => x !== shared); }
    } else dest = { atom: t.atom, what: t.what };
    arrows.push({ kind: radical ? 'fishhook' : 'curved', from, to: dest });
  });
  unmatched = Math.max(unmatched, n - arrows.length);
  return { mode: radical ? 'radical' : 'polar', arrows, unmatched };
}

// ------------------------------------------------------------------ coordinates
function layoutFragments(RD, atoms, bonds) {
  // RDKit lays out the drawn graph (heavy atoms plus the hydrogens that move); 1 unit = 1 bond
  const f = (n, w) => String(n).padStart(w);
  const idx = new Map(atoms.map((a, i) => [a.map, i]));
  const mb = ['', '', '', `${f(atoms.length, 3)}${f(bonds.length, 3)}  0  0  0  0  0  0  0  0999 V2000`,
    ...atoms.map((a) => `${'    0.0000'.repeat(3)} ${a.el.padEnd(3)} 0  0`), ...bonds.map((b) => `${f(idx.get(b.a) + 1, 3)}${f(idx.get(b.b) + 1, 3)}${f(b.order, 3)}  0`), 'M  END', ''].join('\n');
  const m = RD.get_mol(mb, JSON.stringify({ sanitize: false, removeHs: false, kekulize: false }));
  if (!m) throw new ArrowError('RDKit could not lay this structure out.');
  try {
    const xy = m.get_new_coords().split('\n').slice(4, 4 + atoms.length).map((l) => [+l.slice(0, 10) / 1.5, +l.slice(10, 20) / 1.5]);
    return new Map(atoms.map((a, i) => [a.map, xy[i]]));
  } finally { m.delete(); }
}
function fragments(atoms, bonds) {
  const adj = new Map(atoms.map((a) => [a.map, []]));
  bonds.forEach((b) => { adj.get(b.a).push(b.b); adj.get(b.b).push(b.a); });
  const seen = new Set(), out = [];
  for (const a of atoms) { if (seen.has(a.map)) continue; const c = [], q = [a.map]; seen.add(a.map); while (q.length) { const u = q.pop(); c.push(u); for (const v of adj.get(u)) if (!seen.has(v)) { seen.add(v); q.push(v); } } out.push(c); }
  return out.sort((x, y) => y.length - x.length);
}
const mean = (ps) => [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length];
function crowding(placed, pts) { let s = 0; for (const p of placed) for (const q of pts) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < 1.7) s += (1.7 - d) * (1.7 - d) * 10; } return s; }
function placeReactants(xy, frags, formed) {
  // put each further molecule with its reacting atom facing the atom it will bond to
  const done = new Set(frags[0]);
  for (let n = 1; n < frags.length; n++) {
    let pair = null, frag = null;
    for (const fr of frags) { if (done.has(fr[0])) continue; const e = formed.find(([a, b]) => (done.has(a) && fr.includes(b)) || (done.has(b) && fr.includes(a))); if (e) { frag = fr; pair = done.has(e[0]) ? e : [e[1], e[0]]; break; } }
    const placed = [...done].map((m) => xy.get(m));
    if (!frag) {
      frag = frags.find((fr) => !done.has(fr[0]));
      const right = Math.max(...placed.map((p) => p[0])), left = Math.min(...frag.map((m) => xy.get(m)[0])), my = mean(placed)[1], fy = mean(frag.map((m) => xy.get(m)))[1];
      frag.forEach((m) => { const p = xy.get(m); xy.set(m, [p[0] - left + right + 1.8, p[1] - fy + my]); });
    } else {
      const A = xy.get(pair[0]), B = xy.get(pair[1]);
      let best = null;
      const links = formed.filter(([a, b]) => (done.has(a) && frag.includes(b)) || (done.has(b) && frag.includes(a)));
      for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) for (const fl of [1, -1]) {
        const t = (i * Math.PI) / 12, r = (j * Math.PI) / 12, cx = A[0] + 1.9 * Math.cos(t), cy = A[1] + 1.9 * Math.sin(t), c = Math.cos(r), s = Math.sin(r);
        const mv = (m) => { const p = xy.get(m), dx = (p[0] - B[0]) * fl, dy = p[1] - B[1]; return [cx + c * dx - s * dy, cy + s * dx + c * dy]; };
        const pts = frag.map(mv);
        let sc = crowding(placed, pts);
        for (const [a, b] of links) { const [o, f] = done.has(a) ? [a, b] : [b, a], p = xy.get(o), q = mv(f); sc += Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1]) - 1.9); }
        const ys = [...placed, ...pts].map((p) => p[1]); sc += 0.05 * (Math.max(...ys) - Math.min(...ys)); // wide rather than tall
        if (!best || sc < best.sc - 1e-9) best = { sc, pts };
      }
      frag.forEach((m, i) => xy.set(m, best.pts[i]));
    }
    frag.forEach((m) => done.add(m));
  }
}
function placeProducts(xy, frags, ref) {
  // turn (and flip) each product onto the reactant drawing, so unchanged atoms stay put
  const placed = [];
  for (const fr of frags) {
    const P = fr.map((m) => xy.get(m)), Q = fr.map((m) => ref.get(m)), pc = mean(P), qc = mean(Q);
    let best = null;
    for (const fl of [1, -1]) {
      let a = 0, b = 0;
      P.forEach((p, i) => { const x = (p[0] - pc[0]) * fl, y = p[1] - pc[1], u = Q[i][0] - qc[0], v = Q[i][1] - qc[1]; a += x * u + y * v; b += x * v - y * u; });
      const t = Math.atan2(b, a), c = Math.cos(t), s = Math.sin(t);
      const pts = P.map((p) => { const x = (p[0] - pc[0]) * fl, y = p[1] - pc[1]; return [qc[0] + c * x - s * y, qc[1] + s * x + c * y]; });
      const e = pts.reduce((z, p, i) => z + (p[0] - Q[i][0]) ** 2 + (p[1] - Q[i][1]) ** 2, 0);
      if (!best || e < best.e - 1e-9) best = { e, pts };
    }
    let pts = best.pts;
    if (placed.length && crowding(placed, pts) > 0) {
      let win = null;
      for (let r = 0.4; r <= 12 && !win; r += 0.4) for (let i = 0; i < 24; i++) { const t = (i * Math.PI) / 12, q = pts.map((p) => [p[0] + r * Math.cos(t), p[1] + r * Math.sin(t)]); if (crowding(placed, q) === 0) { win = q; break; } }
      pts = win || pts;
    }
    fr.forEach((m, i) => xy.set(m, pts[i])); placed.push(...pts);
  }
}

// ------------------------------------------------------------------ all together
export function inferFlow(RD, smiles, { layout = true } = {}) {
  const parts = splitReaction(smiles);
  const R0 = readSide(RD, parts.reactants, 'reactants'), P0 = readSide(RD, parts.products, 'products');
  if (R0.atoms.filter((a) => a.el !== 'H').length > MAX_HEAVY) throw new ArrowError(`This reaction is too big to draw here (limit: ${MAX_HEAVY} atoms without hydrogens).`);
  const R = explicitSide(R0, 'reactants'), P = explicitSide(P0, 'products');
  const guessed = numberHydrogens(R, P);
  alignKekule(R, P);
  const { c, er, ep } = diff(R, P);
  if (!c.formed.length && !c.broken.length && !c.order.length && !c.charge.length && !c.radical.length) throw new ArrowError('Nothing changes between the two sides under this atom map, so there are no arrows to draw.');
  const moved = [...c.formed, ...c.broken, ...c.order].map(([a, b]) => [a, b]);
  const lone = [...c.charge, ...c.radical, ...c.lone_pairs].map(([m]) => [m, m]);
  const show = new Set([...moved, ...lone].flat());
  // one-electron arrows as soon as an atom of the centre has an unpaired electron on either side
  const radical = [...show].some((m) => er.get(m).radical || ep.get(m).radical);
  const { mode, arrows, unmatched } = matchArrows(c, (m) => er.get(m).el, radical);
  // one connected centre, counting bonds that stay but join two changing atoms
  const kept = [...orders(R).keys(), ...orders(P).keys()].map((k) => k.split('-').map(Number)).filter(([a, b]) => show.has(a) && show.has(b));
  const elementary = components([...moved, ...lone, ...kept]) <= 1;
  const free = (S) => { const heavy = new Set(); S.bonds.forEach((b) => { const x = S.atoms[b.a], y = S.atoms[b.b]; if (x.el !== 'H') heavy.add(y.map); if (y.el !== 'H') heavy.add(x.map); }); S.atoms.forEach((a) => { if (a.el === 'H' && !heavy.has(a.map)) show.add(a.map); }); };
  free(R); free(P);
  const drawn = (S, e) => {
    const h = new Map(), keep = (a) => a.el !== 'H' || show.has(a.map), bonds = [];
    S.bonds.forEach((b) => { const x = S.atoms[b.a], y = S.atoms[b.b]; if (keep(x) && keep(y)) bonds.push({ a: x.map, b: y.map, order: b.order, aromatic: b.aromatic }); else { const k = keep(x) ? x.map : y.map; h.set(k, (h.get(k) || 0) + 1); } });
    return { atoms: S.atoms.filter(keep).map((a) => ({ map: a.map, el: a.el, x: 0, y: 0, charge: a.charge, radical: a.radical, h: h.get(a.map) || 0, lp: e.get(a.map).lp })), bonds };
  };
  const reactants = drawn(R, er), products = drawn(P, ep);
  if (layout) {
    const rx = layoutFragments(RD, reactants.atoms, reactants.bonds), px = layoutFragments(RD, products.atoms, products.bonds);
    placeReactants(rx, fragments(reactants.atoms, reactants.bonds), c.formed);
    placeProducts(px, fragments(products.atoms, products.bonds), rx);
    for (const [S, xy] of [[reactants, rx], [products, px]]) S.atoms.forEach((a) => { const p = xy.get(a.map); a.x = +p[0].toFixed(4); a.y = +p[1].toFixed(4); });
  }
  const notes = [];
  if (!elementary) notes.push('The change does not form one connected centre: this is an overall equation, so the arrows are formal electron bookkeeping, not a single elementary step.');
  if (unmatched) notes.push(`${unmatched} electron unit(s) had no touching partner; the drawing omits them.`);
  if (guessed) notes.push('More than one hydrogen moves and the input does not say which goes where, so the pairing shown is the simplest one.');
  if (parts.agents) notes.push('Species written between the two > signs (agents) are not drawn.');
  return { mode, reactants, products, changes: c, arrows, unmatched, elementary, notes };
}
