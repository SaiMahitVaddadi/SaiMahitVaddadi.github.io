// The reaction explorer: a UMAP map of the 2,100 gold reactions, a sortable table, and a detail
// panel that draws the gold-mapped reaction and shows how each mapper did on it.
import { initEmbed } from './reactions-embed.js';
import { drawSide, loadOctet, setDrawStyle, octetReady, styleWeight, styleZoom, arrowGeometry, drawArrows, sourceAtoms, shellHalos, COLOURS, bondKey } from './mech-render.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NAMES = { atommap: 'AtomMap', rxnmapper_v2: 'RXNMapper v2', localmapper_202403: 'LocalMapper', 'rxnmapper_0.5.0': 'RXNMapper', rxnutils: 'rxnutils', chytorch: 'Chytorch', agavechem: 'AgaveChem', indigo: 'Indigo' };
const SETS = { rgd1: ['RGD1', '#d2722a'], rdb7: ['RDB7', '#8a6bb8'], indist: ['Literature', '#2a5db0'] };
const BFC = { 1: '#1f8a4c', 2: '#7fb13a', 3: '#e0b12a', 4: '#e07a2a', 5: '#c2372b' };
const MEAS = ['exact map, all atoms with H', 'exact map, heavy atoms', 'reaction centre'];
const nb = (bf) => (bf === 'b+f≥5' ? 5 : bf ? (+bf.match(/b(\d+)/)[1] + +bf.match(/f(\d+)/)[1]) : 0);

const S = { rows: [], tools: [], view: null, sel: null, sort: { key: 'id', dir: 1 }, shown: 200, chunks: new Map() };

(async () => {
  await loadOctet(new URL('vendor/octet.js', document.baseURI).href);
  const d = await (await fetch('data/reactions.json')).json();
  S.tools = d.tools;
  S.rows = d.reactions.map((r) => ({ ...r, nbonds: nb(r.bf) }));
  $('rx-method').textContent = 'Map: ' + d.umap;
  // robust extent (0.5th-99.5th percentile): a few far-out reactions would otherwise squash the rest
  const pts = S.rows.filter((r) => r.xy).map((r) => r.xy);
  const q = (arr, f) => { const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.max(0, Math.round(f * (a.length - 1))))]; };
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const [ax, bx, ay, by] = [q(xs, 0.005), q(xs, 0.995), q(ys, 0.005), q(ys, 0.995)], px = (bx - ax) * 0.04, py = (by - ay) * 0.04;
  S.ext = [ax - px, bx + px, ay - py, by + py];
  wire();
  update();
  initEmbed(S, () => { $('rx-method').textContent = ''; drawMap(); });
  const want = location.hash.slice(1);
  if (want && S.rows.some((r) => r.id === want)) select(want);
})();

// ---------- filtering ----------
function filters() {
  const q = $('rx-q').value.trim().toLowerCase();
  const sets = new Set([...document.querySelectorAll('[data-set]')].filter((x) => x.checked).map((x) => x.dataset.set));
  const bf = $('rx-bf').value;
  return (r) => sets.has(r.set) && (!bf || (bf === '5' ? r.nbonds >= 5 : r.nbonds === +bf)) && (!q || r.id.toLowerCase().includes(q) || r.rxn.toLowerCase().includes(q));
}
const m = () => +$('rx-m').value;
const nright = (r) => S.tools.filter((t) => r.res[t] && r.res[t][m()] === 1).length;
const ndefined = (r) => S.tools.filter((t) => r.res[t] && r.res[t][m()] !== null && r.res[t][m()] !== undefined).length;

function update() {
  const keep = filters();
  S.visible = S.rows.filter(keep);
  drawMap();
  drawKey();
  drawTable();
}

// ---------- the map ----------
function colourOf(r) {
  const c = $('rx-c').value;
  if (c === 'set') return SETS[r.set][1];
  if (c === 'bf') return BFC[Math.min(5, r.nbonds)] || '#999';
  const n = ndefined(r);
  if (!n) return '#bbb';
  const t = nright(r) / n; // red (none right) -> green (all right)
  const a = [194, 55, 43], b = [31, 138, 76];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
}
function drawKey() {
  const c = $('rx-c').value;
  let html = '';
  if (c === 'set') html = Object.values(SETS).map(([n, col]) => `<span><i style="background:${col}"></i>${n}</span>`).join('');
  else if (c === 'bf') html = [1, 2, 3, 4, 5].map((k) => `<span><i style="background:${BFC[k]}"></i>${k === 5 ? '5+' : k} bond${k > 1 ? 's' : ''}</span>`).join('');
  else html = `<span><i style="background:rgb(194,55,43)"></i>no mapper right</span><span><i style="background:rgb(112,96,60)"></i>half</span><span><i style="background:rgb(31,138,76)"></i>all mappers right</span><span>(${MEAS[m()]}; ${S.tools.length} mappers)</span>`;
  $('rx-key').innerHTML = html;
}
function canvasSize() {
  const cv = $('rx-map'), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * devicePixelRatio)) { cv.width = Math.round(w * devicePixelRatio); cv.height = Math.round(h * devicePixelRatio); }
  return [w, h];
}
function proj() {
  const [W, H] = canvasSize();
  const v = S.view || { k: 1, x: 0, y: 0 }, [x0, x1, y0, y1] = S.ext, pad = 24;
  const s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
  const ox = (W - s * (x1 - x0)) / 2, oy = (H - s * (y1 - y0)) / 2;
  const cl = (a, lo, hi) => Math.max(lo, Math.min(hi, a)); // outliers sit on the edge
  return (p) => [v.x + v.k * (ox + (cl(p[0], x0, x1) - x0) * s), v.y + v.k * (H - oy - (cl(p[1], y0, y1) - y0) * s)];
}
function drawMap() {
  const cv = $('rx-map'), g = cv.getContext('2d');
  canvasSize();
  g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  const P = proj(), vis = new Set(S.visible.map((r) => r.id));
  const k = (S.view && S.view.k) || 1, rad = Math.min(5, 2.6 * Math.sqrt(k));
  for (const pass of [0, 1]) for (const r of S.rows) {
    if (!r.xy) continue;
    const on = vis.has(r.id);
    if ((pass === 0) === on) continue; // filtered-out points first, faint
    const [x, y] = P(r.xy);
    g.globalAlpha = on ? 0.85 : 0.08;
    g.fillStyle = on ? colourOf(r) : '#999';
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  if (S.sel) {
    const r = S.rows.find((x) => x.id === S.sel);
    if (r && r.xy) { const [x, y] = P(r.xy); g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, rad + 5, 0, 7); g.stroke(); }
  }
}
function nearest(ev) {
  const b = $('rx-map').getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top, P = proj();
  let best = null, bd = 64;
  for (const r of S.visible) { if (!r.xy) continue; const [px, py] = P(r.xy), d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; best = r; } }
  return [best, x, y];
}

// ---------- the table ----------
const COLS = () => [
  ['id', 'Reaction', (r) => esc(r.id)],
  ['set', 'Set', (r) => SETS[r.set][0]],
  ['nbonds', 'Bonds changed', (r) => (r.nbonds >= 5 ? '5+' : r.nbonds || '?')],
  ['heavy', 'Heavy atoms', (r) => r.heavy ?? ''],
  ['nright', 'Mappers right', (r) => `${nright(r)}/${ndefined(r)}`],
  ...S.tools.map((t) => [`t:${t}`, NAMES[t] || t, (r) => { const v = r.res[t] && r.res[t][m()]; return v === 1 ? '<span class="y">✓</span>' : v === 0 ? '<span class="n">✗</span>' : '<span class="na">–</span>'; }]),
  ['rxn', 'Reaction SMILES', (r) => `<span class="rxsmi" title="${esc(r.rxn)}">${esc(r.rxn)}</span>`],
];
function sortVal(r, key) {
  if (key === 'nright') return nright(r) / (ndefined(r) || 1);
  if (key.startsWith('t:')) { const v = r.res[key.slice(2)]; return v ? (v[m()] ?? -1) : -2; }
  return r[key] ?? '';
}
function drawTable() {
  const { key, dir } = S.sort;
  const rows = [...S.visible].sort((a, b) => { const x = sortVal(a, key), y = sortVal(b, key); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
  S.sorted = rows;
  const cols = COLS();
  const head = `<thead><tr>${cols.map(([k, n]) => `<th data-k="${k}" aria-sort="${k === key ? (dir > 0 ? 'ascending' : 'descending') : 'none'}" scope="col">${esc(n)}</th>`).join('')}</tr></thead>`;
  const body = rows.slice(0, S.shown).map((r) => `<tr data-id="${esc(r.id)}"${r.id === S.sel ? ' class="sel"' : ''}>${cols.map(([, , f]) => `<td>${f(r)}</td>`).join('')}</tr>`).join('');
  $('rx-table').innerHTML = head + `<tbody>${body}</tbody>`;
  $('rx-more').hidden = rows.length <= S.shown;
  $('rx-count').textContent = `${rows.length.toLocaleString()} of ${S.rows.length.toLocaleString()} reactions shown · measure: ${MEAS[m()]}`;
}

// ---------- the detail panel (summary) and the viewer (drawing) ----------
async function chunk(k) {
  const i = Math.floor(k / 100);
  if (!S.chunks.has(i)) S.chunks.set(i, fetch(`data/rxnxy/${String(i).padStart(3, '0')}.json`).then((r) => r.json()));
  return (await S.chunks.get(i))[k % 100];
}
const TCH = new Map();
async function toolChunk(k) {
  const i = Math.floor(k / 100);
  if (!TCH.has(i)) TCH.set(i, fetch(`data/rxntools/${String(i).padStart(3, '0')}.json`).then((r) => r.json()).catch(() => []));
  return (await TCH.get(i))[k % 100] || {};
}
const ACH = new Map();
async function abbrChunk(k) {
  const i = Math.floor(k / 100);
  if (!ACH.has(i)) ACH.set(i, fetch(`data/rxnabbr/${String(i).padStart(3, '0')}.json`).then((r) => r.json()).catch(() => []));
  return (await ACH.get(i))[k % 100] || null;
}
const mark = (v) => (v === 1 ? '<span class="y">✓</span>' : v === 0 ? '<span class="n">✗</span>' : '<span class="na">–</span>');
async function select(id) {
  S.sel = id;
  history.replaceState(null, '', '#' + id);
  drawMap();
  document.querySelectorAll('#rx-table tr.sel').forEach((x) => x.classList.remove('sel'));
  const tr = document.querySelector(`#rx-table tr[data-id="${CSS.escape(id)}"]`); if (tr) tr.classList.add('sel');
  const r = S.rows.find((x) => x.id === id), el = $('rx-detail');
  el.innerHTML = `<h2 style="margin:0;font-size:1.17em">${esc(r.id)}</h2><p class="small" style="margin:4px 0 8px">${SETS[r.set][0]} · ${r.nbonds >= 5 ? '5 or more' : r.nbonds} bond${r.nbonds === 1 ? '' : 's'} broken or formed${r.heavy ? ` · ${r.heavy} heavy atoms` : ''}${r.radical ? ' · radical' : ''}</p><div class="pic">Loading…</div>`;
  const [c, td, ab] = await Promise.all([chunk(r.k), toolChunk(r.k), abbrChunk(r.k)]);
  if (S.sel !== id) return;
  const tbl = `<table><thead><tr><th>Mapper</th>${MEAS.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${S.tools.map((t) => `<tr data-src="${esc(t)}" style="cursor:pointer" title="Show ${esc(NAMES[t] || t)}’s map in the viewer"><td>${esc(NAMES[t] || t)}</td>${[0, 1, 2].map((i) => `<td>${mark(r.res[t] && r.res[t][i])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  el.querySelector('.pic').outerHTML = `<p class="small" style="margin:0 0 2px"><b>How each mapper did</b> <span style="color:var(--muted)">(click a row to draw its map below)</span></p>${tbl}
    <p class="small" style="margin:12px 0 2px"><b>Reaction SMILES</b> (what each mapper was given)</p><div class="mono-wrap">${esc(r.rxn)}</div>
    ${r.rinchi ? `<p class="small" style="margin:2px 0"><b>RInChI-style</b></p><div class="mono-wrap">${esc(r.rinchi)}</div>` : ''}
    ${r.smirks ? `<p class="small" style="margin:2px 0"><b>SMIRKS template</b> (centre + 1 bond; ${r.smirks.ok ? 're-applying it gives the products' : 're-applying it does <i>not</i> give the products'})</p><div class="mono-wrap">${esc(r.smirks.s)}</div>` : ''}
    <p class="small"><a href="#rx-viewer">Drawing, arrows and reaction centre ↓</a></p>`;
  el.querySelectorAll('tr[data-src]').forEach((x) => x.addEventListener('click', () => { V.src = x.dataset.src; vdraw(); $('rx-viewer').scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  V.r = r; V.c = c; V.td = td; V.ab = ab;
  if (V.src !== 'gold' && !td[V.src]) V.src = 'gold';
  $('rx-viewer').hidden = false;
  vdraw();
}

// ---------- the viewer: the same views as the Mechanism section, for any of the 2,100 ----------
const V = { r: null, c: null, td: {}, ab: null, src: 'gold', view: 'arrows', maps: true, elec: false, wrong: true, k: 1, shellMode: 'whole', anim: { t: 0, playing: false, raf: 0 } };
const WRONG = '#ff9b9b';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// bond and atom changes between two sides keyed by map number (used where no electron flow exists)
function sideChanges(R, P) {
  const bo = (side) => new Map(side.bonds.map((b) => [bondKey(b.a, b.b), [b.a, b.b, b.order]]));
  const r = bo(R), p = bo(P), out = { formed: [], broken: [], order: [], charge: [], radical: [], lone_pairs: [] };
  for (const [k, [a, b, o]] of r) { if (!p.has(k)) out.broken.push([a, b, o]); else if (p.get(k)[2] !== o) out.order.push([a, b, o, p.get(k)[2]]); }
  for (const [k, [a, b, o]] of p) if (!r.has(k)) out.formed.push([a, b, o]);
  const pa = new Map(P.atoms.map((x) => [x.map, x]));
  for (const x of R.atoms) {
    const y = pa.get(x.map); if (!y) continue;
    if ((x.charge || 0) !== (y.charge || 0)) out.charge.push([x.map, x.charge || 0, y.charge || 0]);
    if ((x.radical || 0) !== (y.radical || 0)) out.radical.push([x.map, (y.radical || 0) - (x.radical || 0)]);
  }
  return out;
}
// a mapper's heavy-atom answer, written in the gold numbering: product atom g -> the reactant atom it implies
function relabel(P, d) {
  const to = (m) => (d[m] === undefined ? m : d[m] > 0 ? d[m] : 20000 + m);
  return {
    atoms: P.atoms.map((a) => (d[a.map] === undefined ? a : { ...a, map: to(a.map), mapNum: d[a.map] > 0 ? d[a.map] : 0 })),
    bonds: P.bonds.map((b) => ({ ...b, a: to(b.a), b: to(b.b) })),
  };
}
// what to draw for the chosen source: {flow, sides, wrongR, wrongP, smiles, notes, why}
function vcurrent() {
  const { c, r } = V, notes = [];
  const gold = typeof c.flow === 'object' && c.flow ? c.flow : null;
  const heavy = c.r && c.p ? { reactants: c.r, products: c.p, changes: sideChanges(c.r, c.p), arrows: [] } : null;
  if (V.src === 'gold') {
    if (gold && gold.balanced) notes.push(balancedNote(gold.balanced));
    if (!gold) notes.push(`No curved arrows: ${whyNot(c.flow)} The drawing shows heavy atoms with the gold map.`);
    return { flow: gold || heavy, arrows: !!gold, smiles: c.gold, notes, wR: new Set(), wP: new Set() };
  }
  const t = V.src, e = V.td[t], name = NAMES[t] || t, res = r.res[t] || [];
  if (!e) return { flow: null, smiles: '', notes: [`${name} gave no map for this reaction.`], wR: new Set(), wP: new Set() };
  const right = res[0] != null ? res[0] : res[1];
  if (right === 1) {
    notes.push(`${name}’s map is the gold map (up to symmetry-equivalent atoms), so the drawing is the gold one.`);
    return { flow: gold || heavy, arrows: !!gold, smiles: e.s, notes, wR: new Set(), wP: new Set() };
  }
  if (res[1] === 1) notes.push(`${name} pairs every heavy atom correctly but moves a hydrogen differently from the gold map.`);
  else notes.push(`${name}’s map differs from the gold one, so these changes and arrows describe a different (wrong) reaction. A plausible-looking map can still push electrons the wrong way.`);
  const w = new Set(e.w || []);
  if (e.f && typeof e.f === 'object') {
    if (e.f.balanced) notes.push(balancedNote(e.f.balanced));
    notes.push('Map numbers here are the mapper’s own; atoms ringed in red are the ones it pairs with the wrong partner.');
    return { flow: e.f, arrows: true, smiles: e.s, notes, wR: w, wP: w };
  }
  if (e.f) notes.push(`No curved arrows for this map: ${whyNot(e.f)}`);
  if (heavy && e.d) {
    const d = Object.fromEntries(Object.entries(e.d).map(([k, v]) => [+k, v]));
    const P = relabel(c.p, d);
    const wP = new Set(Object.keys(d).map((g) => (d[g] > 0 ? d[g] : 20000 + +g)));
    const wR = new Set([...Object.keys(d).map(Number), ...Object.values(d).filter((x) => x > 0)]);
    notes.push('Heavy atoms only, numbered as in the gold map: each product atom carries the number of the reactant atom this mapper pairs it with.');
    return { flow: { reactants: c.r, products: P, changes: sideChanges(c.r, P), arrows: [] }, arrows: false, smiles: e.s, notes, wR, wP };
  }
  notes.push('Its map could not be laid over the gold molecules, so only the SMILES is shown.');
  return { flow: null, smiles: e.s, notes, wR: new Set(), wP: new Set() };
}
function balancedNote(b) {
  const c = (xs) => { const n = new Map(); xs.forEach((x) => n.set(x, (n.get(x) || 0) + 1)); return [...n].map(([x, k]) => (k > 1 ? `${k} × ${x}` : x)).join(', '); };
  const parts = [];
  if (b.byproducts && b.byproducts.length) parts.push(`by-products added to the products: ${c(b.byproducts)}`);
  if (b.reactants_added && b.reactants_added.length) parts.push(`added to the reactants: ${c(b.reactants_added)}`);
  if (b.reagents_dropped && b.reagents_dropped.length) parts.push(`reagents left out (no atom reaches the product): ${c(b.reagents_dropped)}`);
  return `The record does not balance, so it was balanced here before inferring arrows (not in the literature record) — ${parts.join('; ')}. [H][H] is H₂ and [H+] a proton.`;
}
function whyNot(f) {
  const s = String(f || '');
  const nb = s.match(/not balanced automatically: (.*)$/);
  if (nb) return `the record does not balance and could not be balanced automatically (${nb[1].trim()}).`;
  const bb = s.match(/balanced, but: (.*)$/);
  if (bb) return `even after balancing, arrows could not be inferred (${bb[1].slice(0, 140)}).`;
  if (/HydrogenBalance/.test(s)) return 'the two sides do not have the same number of hydrogens (literature reactions often leave out by-products), so no electron bookkeeping is possible.';
  if (/not fully atom-mapped|Unmapped|differ between/.test(s)) return 'not every atom is mapped on both sides (the literature gold leaves leaving groups and reagents unmapped).';
  return 'arrows could not be inferred (' + s.slice(0, 140) + ').';
}

function frame(parts, w, h, label) {
  const room = Math.max(320, ($('rv-canvas').clientWidth || 900) - 8);
  const zoom = Math.min((octetReady() ? 2.1 : 1.15) * styleZoom(), room / w);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}" width="${Math.ceil(w * zoom)}" height="${Math.ceil(h * zoom)}" role="img" aria-label="${esc(label)}"><rect width="100%" height="100%" fill="#fff"/>${parts}</svg>`;
}
function scheme(f, oR, oP, overlayR, label = 'Reaction scheme') {
  const R = drawSide(f.reactants, oR), P = drawSide(f.products, oP);
  const arrows = overlayR ? overlayR(R) : '';
  const gap = 90, pad = 26, extra = overlayR ? 0.9 * R.scale : 0;
  const rW = R.bbox[2] - R.bbox[0], rH = R.bbox[3] - R.bbox[1], pW = P.bbox[2] - P.bbox[0], pH = P.bbox[3] - P.bbox[1];
  const H = Math.max(rH + 2 * extra, pH) + 2 * pad, W = rW + 2 * extra + gap + pW + 2 * pad;
  const rx = pad + extra - R.bbox[0], ry = H / 2 - (R.bbox[1] + R.bbox[3]) / 2;
  const px = pad + 2 * extra + rW + gap - P.bbox[0], py = H / 2 - (P.bbox[1] + P.bbox[3]) / 2;
  const ax0 = pad + 2 * extra + rW + 18, ax1 = ax0 + gap - 36, ay = H / 2;
  const rxn = `<line x1="${ax0}" y1="${ay}" x2="${ax1 - 8}" y2="${ay}" stroke="#111" stroke-width="${(1.6 * styleWeight()).toFixed(2)}"/><path d="M${ax1} ${ay}l-11 -4.5v9z" fill="#111"/>`;
  return frame(`<g transform="translate(${rx.toFixed(1)},${ry.toFixed(1)})">${R.svg}${arrows}</g>${rxn}<g transform="translate(${px.toFixed(1)},${py.toFixed(1)})">${P.svg}</g>`, W, H, label);
}
const wrongHalo = (set, extra) => { const h = new Map(extra || []); if (V.wrong) set.forEach((m) => h.set(m, WRONG)); return h; };
function sceneArrows(cur) {
  const f = cur.flow, lp = V.elec ? null : sourceAtoms(f.arrows);
  return scheme(f, { electrons: V.elec, lpAtoms: lp, maps: V.maps, halo: wrongHalo(cur.wR) }, { electrons: V.elec, maps: V.maps, halo: wrongHalo(cur.wP) },
    (R) => drawArrows(arrowGeometry(f.arrows, R, f.reactants), R), 'Reaction with curved arrows');
}
function scenePlain(cur) {
  return scheme(cur.flow, { electrons: V.elec, maps: V.maps, halo: wrongHalo(cur.wR) }, { electrons: V.elec, maps: V.maps, halo: wrongHalo(cur.wP) }, null, 'Mapped reaction');
}
function sceneChanges(cur) {
  const f = cur.flow, bR = new Map(), bP = new Map(), dash = new Set(), atoms = new Map(), ring = new Set();
  f.changes.broken.forEach(([a, b]) => { bR.set(bondKey(a, b), COLOURS.broken); dash.add(bondKey(a, b)); });
  f.changes.formed.forEach(([a, b]) => bP.set(bondKey(a, b), COLOURS.formed));
  f.changes.order.forEach(([a, b]) => { bR.set(bondKey(a, b), COLOURS.order); bP.set(bondKey(a, b), COLOURS.order); });
  [...f.changes.charge.map((x) => x[0]), ...f.changes.radical.map((x) => x[0]), ...(f.changes.lone_pairs || []).map((x) => x[0])].forEach((m) => { atoms.set(m, COLOURS.atom); ring.add(m); });
  return scheme(f, { bondColour: bR, bondDash: dash, atomColour: atoms, ring, electrons: V.elec, maps: V.maps, halo: wrongHalo(cur.wR) },
    { bondColour: bP, atomColour: atoms, ring, electrons: V.elec, maps: V.maps, halo: wrongHalo(cur.wP) }, null, 'What changed');
}
function elOf(side, m) { const a = side.atoms.find((x) => x.map === m); return a ? a.el : '?'; }
function changeList(f) {
  const R = f.reactants, rows = [], ord = (o) => ({ 1: 'single', 1.5: 'aromatic', 2: 'double', 3: 'triple' }[o] || o);
  const n = (m) => (m >= 20000 ? 'unmapped' : m);
  f.changes.formed.forEach(([a, b, o]) => rows.push(`<li><i style="background:${COLOURS.formed}"></i>${elOf(f.products, a)}${n(a)}–${elOf(f.products, b)}${n(b)} formed (${ord(o)})</li>`));
  f.changes.broken.forEach(([a, b, o]) => rows.push(`<li><i style="background:${COLOURS.broken}"></i>${elOf(R, a)}${a}–${elOf(R, b)}${b} broken (${ord(o)})</li>`));
  f.changes.order.forEach(([a, b, x, y]) => rows.push(`<li><i style="background:${COLOURS.order}"></i>${elOf(R, a)}${a}–${elOf(R, b)}${b} ${ord(x)} → ${ord(y)}</li>`));
  f.changes.charge.forEach(([m, x, y]) => rows.push(`<li><i style="background:${COLOURS.atom}"></i>${elOf(R, m)}${m} charge ${x} → ${y}</li>`));
  f.changes.radical.forEach(([m, d]) => rows.push(`<li><i style="background:${COLOURS.atom}"></i>${elOf(R, m)}${m} ${d > 0 ? 'gains' : 'loses'} ${Math.abs(d)} unpaired electron${Math.abs(d) > 1 ? 's' : ''}</li>`));
  (f.changes.lone_pairs || []).forEach(([m, x, y]) => rows.push(`<li><i style="background:${COLOURS.atom};opacity:.5"></i>${elOf(R, m)}${m} lone pairs ${x} → ${y}</li>`));
  return rows.join('') || '<li>No bond changes under this map.</li>';
}
function centreOf(f) {
  const c = new Set();
  f.changes.formed.concat(f.changes.broken).forEach(([a, b]) => { c.add(a); c.add(b); });
  f.changes.order.forEach(([a, b]) => { c.add(a); c.add(b); });
  f.changes.charge.forEach(([m]) => c.add(m)); f.changes.radical.forEach(([m]) => c.add(m));
  return c;
}
// shell_abbrev JSON -> renderer side: unique keys, map numbers kept for display, R labels (as in mechanism.js)
function abbrevSide(side) {
  const keyOf = (a) => (a.map > 0 ? a.map : 100000 + a.i);
  const byI = new Map(side.atoms.map((a) => [a.i, keyOf(a)]));
  return {
    atoms: side.atoms.map((a) => ({ map: keyOf(a), mapNum: a.map || 0, el: a.el === '*' ? 'C' : a.el, label: a.label, x: a.x, y: a.y, charge: a.charge, radical: a.radical, role: a.role })),
    bonds: side.bonds.filter((b) => byI.has(b.a) && byI.has(b.b)).map((b) => ({ a: byI.get(b.a), b: byI.get(b.b), order: b.order })),
  };
}
function shellPanel(cur) {
  const el = $('rv-shell');
  if (!cur.flow) { el.innerHTML = ''; return; }
  const ab = V.src === 'gold' && Array.isArray(V.ab) ? V.ab : null;
  if (V.shellMode === 'r' && !ab) V.shellMode = 'whole';
  const ks = V.shellMode === 'r' ? ab.map((_, k) => k) : [0, 1, 2, 3];
  if (!ks.includes(V.k)) V.k = Math.min(V.k, ks[ks.length - 1]);
  let svg;
  if (V.shellMode === 'r') {
    const p = ab[V.k], R = abbrevSide(p.reactants), P = abbrevSide(p.products);
    const halo = (side) => new Map(side.atoms.filter((a) => a.role).map((a) => [a.map, a.role === 'centre' ? COLOURS.centre : COLOURS.shell]));
    svg = scheme({ reactants: R, products: P }, { maps: V.maps, halo: halo(R) }, { maps: V.maps, halo: halo(P) }, null, 'Reaction centre with the rest folded into R groups');
  } else {
    const f = cur.flow, c = centreOf(f);
    svg = scheme(f, { maps: V.maps, halo: shellHalos(f.reactants, c, V.k) }, { maps: V.maps, halo: shellHalos(f.products, c, V.k) }, null, 'Reaction centre and k-shell');
  }
  el.innerHTML = `<div class="row" style="justify-content:space-between;margin-top:18px;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Reaction centre and its k-shell</h3>
    <div class="row" style="gap:8px;flex-wrap:wrap"><div class="seg" role="group" aria-label="Shell radius k">${ks.map((k) => `<button type="button" data-k="${k}" aria-pressed="${k === V.k}">k = ${k}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Rest of the molecule"><button type="button" data-sm="whole" aria-pressed="${V.shellMode === 'whole'}">Whole molecule</button>${ab ? `<button type="button" data-sm="r" aria-pressed="${V.shellMode === 'r'}">Rest as R groups</button>` : ''}</div></div></div>
    <div class="canvas rx-shell">${svg}</div>
    <p class="small" style="color:var(--muted)"><span class="sw" style="background:${COLOURS.centre}"></span> reaction centre (atoms whose bonds, charge or unpaired electrons change under ${V.src === 'gold' ? 'the gold map' : 'this mapper’s map'}) · <span class="sw" style="background:${COLOURS.shell}"></span> one bond away${V.shellMode === 'whole' ? ` · <span class="sw" style="background:${COLOURS.shell2}"></span> two or more bonds away, up to k. A wrong map usually gives a bigger centre: it has to break and re-form bonds the real reaction leaves alone.` : '. Everything beyond the shell is one label per piece: Me, Et, Ph, Ar (an aromatic ring), (CH<sub>2</sub>)<sub>n</sub>, or R<sub>n</sub> (R<sup>ring</sup> closes a ring). The same R is the same atoms on both sides. Rules: <code>analysis/shell_abbrev.py</code>.'}${V.src !== 'gold' ? ' R-group panels are drawn for the gold map only.' : ''}</p>`;
  el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { V.k = +b.dataset.k; shellPanel(vcurrent()); }));
  el.querySelectorAll('[data-sm]').forEach((b) => (b.onclick = () => { V.shellMode = b.dataset.sm; shellPanel(vcurrent()); }));
}

function vdraw() {
  if (!V.r) return;
  cancelAnimationFrame(V.anim.raf); V.anim.playing = false; syncPlay();
  const r = V.r;
  $('rv-title').textContent = r.id;
  $('rv-sub').textContent = `${SETS[r.set][0]} · ${r.nbonds >= 5 ? '5 or more' : r.nbonds} bond${r.nbonds === 1 ? '' : 's'} broken or formed${r.radical ? ' · radical' : ''}`;
  $('rv-src').innerHTML = `<button type="button" class="chip" data-src="gold" aria-pressed="${V.src === 'gold'}">Gold map</button>` + S.tools.map((t) => {
    const e = V.td[t], rr = r.res[t] || [], v = rr[m()] ?? rr[1];
    const tag = !e ? '<span class="na" aria-label="no map">–</span>' : v === 1 ? '<span class="ok" aria-label="right">✓</span>' : v === 0 ? '<span class="bad" aria-label="wrong">✗</span>' : '<span class="na">–</span>';
    return `<button type="button" class="chip" data-src="${esc(t)}" aria-pressed="${V.src === t}"${e ? '' : ' disabled'} title="${esc(e ? e.s : 'no map')}">${esc(NAMES[t] || t)} ${tag}</button>`;
  }).join('') + `<span class="small" style="color:var(--muted)">✓/✗ under: ${MEAS[m()]}${r.set === 'indist' && m() === 0 ? ' (not defined for the literature set, so heavy atoms here)' : ''}</span>`;
  [...$('rv-view').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === V.view));
  $('rv-animctl').hidden = V.view !== 'animate';
  const cur = vcurrent();
  V.cur = cur;
  $('rv-smiles').textContent = cur.smiles || '';
  const notes = [...cur.notes];
  if (!cur.flow) {
    $('rv-canvas').innerHTML = '<p class="small" style="padding:20px">Nothing to draw for this map.</p>';
    $('rv-changes').innerHTML = ''; $('rv-shell').innerHTML = '';
  } else {
    let view = V.view;
    if (view === 'arrows' && !cur.arrows) { view = 'changes'; notes.unshift('Showing “What changed”: curved arrows need an electron-balanced, fully mapped reaction.'); }
    if (view === 'animate') drawMorph();
    else $('rv-canvas').innerHTML = view === 'changes' ? sceneChanges(cur) : view === 'plain' ? scenePlain(cur) : sceneArrows(cur);
    $('rv-changes').innerHTML = changeList(cur.flow);
    if (cur.arrows) {
      notes.push(cur.flow.mode === 'radical' ? 'Radical step: fishhook arrows, one electron each.' : 'Polar step: each arrow moves an electron pair.');
      notes.push('Arrows are inferred from the net change in the atom map, not computed from a transition state.');
      (cur.flow.notes || []).forEach((n) => notes.push(n));
    }
    if (V.view === 'animate' && !cur.arrows) notes.push('The two sides were laid out separately here, so the animation moves atoms further than they really travel.');
    shellPanel(cur);
  }
  $('rv-notes').innerHTML = notes.map((n) => `<li>${esc(n)}</li>`).join('');
  $('rv-elec').disabled = !(cur.flow && cur.arrows);
  $('rv-wrong').closest('label').hidden = V.src === 'gold';
  $('rv-cdxml').hidden = !octetReady() || !cur.flow;
  $('rv-rxn').disabled = !cur.flow;
}

// ---------- morph (as in the Mechanism section) ----------
function drawMorph() {
  const f = V.cur && V.cur.flow; if (!f) return;
  const t = ease(V.anim.t), s = 42;
  const A = new Map(f.reactants.atoms.map((a) => [a.map, a])), B = new Map(f.products.atoms.map((a) => [a.map, a]));
  const P = new Map();
  for (const [mm, a] of A) { const b = B.get(mm) || a; P.set(mm, [(a.x + (b.x - a.x) * t) * s, -(a.y + (b.y - a.y) * t) * s]); }
  for (const [mm, b] of B) if (!P.has(mm)) P.set(mm, [b.x * s, -b.y * s]);
  const bonds = new Map();
  f.reactants.bonds.forEach((b) => bonds.set(bondKey(b.a, b.b), { a: b.a, b: b.b, r: b.order, p: 0 }));
  f.products.bonds.forEach((b) => { const k = bondKey(b.a, b.b); const o = bonds.get(k) || { a: b.a, b: b.b, r: 0 }; o.p = b.order; bonds.set(k, o); });
  const lw = 1.6 * styleWeight();
  let svg = '';
  for (const o of bonds.values()) {
    const p = P.get(o.a), q = P.get(o.b); if (!p || !q) continue;
    let op = 1, order = t < 0.5 ? o.r : o.p, col = '#111';
    if (!o.r) { op = t; order = o.p; col = COLOURS.formed; } else if (!o.p) { op = 1 - t; order = o.r; col = COLOURS.broken; } else if (o.r !== o.p) col = COLOURS.order;
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, ux = -dy / L, uy = dx / L;
    const offs = order === 2 ? [-3.6, 3.6] : order === 3 ? [-5.5, 0, 5.5] : [0];
    for (const off of offs) svg += `<line x1="${(p[0] + ux * off).toFixed(1)}" y1="${(p[1] + uy * off).toFixed(1)}" x2="${(q[0] + ux * off).toFixed(1)}" y2="${(q[1] + uy * off).toFixed(1)}" stroke="${col}" stroke-opacity="${op.toFixed(2)}" stroke-width="${(col === '#111' ? lw : lw * 1.35).toFixed(2)}" stroke-linecap="round"/>`;
  }
  for (const [mm, a] of A) {
    if (a.el === 'C' && !(a.charge || a.radical)) continue;
    const [x, y] = P.get(mm);
    svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="#fff"/><text x="${x.toFixed(1)}" y="${(y + 6).toFixed(1)}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="17" fill="#111">${a.el}</text>`;
  }
  if (V.maps) for (const [mm, a] of A) { if (!(a.mapNum ?? mm) || mm >= 10000) continue; const [x, y] = P.get(mm); svg += `<text x="${(x + 10).toFixed(1)}" y="${(y - 9).toFixed(1)}" font-family="Arial,Helvetica,sans-serif" font-size="10" fill="${COLOURS.map}">${a.mapNum ?? mm}</text>`; }
  const xs = [...P.values()].map((p) => p[0]), ys = [...P.values()].map((p) => p[1]);
  const x0 = Math.min(...xs) - 40, y0 = Math.min(...ys) - 40, w = Math.max(...xs) - x0 + 40, h = Math.max(...ys) - y0 + 40;
  $('rv-canvas').innerHTML = frame(`<g transform="translate(${(-x0).toFixed(1)},${(-y0).toFixed(1)})">${svg}</g>`, w, h, 'Reactants morphing into products');
  $('rv-t').value = Math.round(V.anim.t * 100);
  $('rv-tlabel').textContent = V.anim.t < 0.02 ? 'reactants' : V.anim.t > 0.98 ? 'products' : 'bonds breaking / forming';
}
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
let last = 0;
function loop(ts) {
  if (!V.anim.playing) return;
  if (ts && last) { V.anim.t += (ts - last) / 2600; if (V.anim.t > 1.25) V.anim.t = -0.25; }
  last = ts || 0;
  const keep = V.anim.t; V.anim.t = Math.max(0, Math.min(1, keep)); drawMorph(); V.anim.t = keep;
  V.anim.raf = requestAnimationFrame(loop);
}
function syncPlay() { $('rv-play').textContent = V.anim.playing ? 'Pause' : 'Play'; $('rv-play').setAttribute('aria-pressed', V.anim.playing); if (!V.anim.playing) last = 0; }

// ---------- export ----------
function flash(msg) { $('rv-status').textContent = msg; setTimeout(() => { if ($('rv-status').textContent === msg) $('rv-status').textContent = ''; }, 3200); }
async function copy(text, what) { try { await navigator.clipboard.writeText(text); flash(`${what} copied.`); } catch { flash(`Could not copy ${what} here — select it from the page instead.`); } }
async function copyCdxml() {
  const O = await loadOctet(new URL('vendor/octet.js', document.baseURI).href);
  const cur = V.cur; if (!O || !cur || !cur.flow) return;
  const side = cur.flow.reactants, idx = new Map(side.atoms.map((a, i) => [a.map, i]));
  const arrows = cur.arrows ? cur.flow.arrows : [];
  const R = drawSide(side, { electrons: V.elec, lpAtoms: sourceAtoms(arrows) });
  const mol = JSON.parse(JSON.stringify(R.mol));
  if (arrows.length) {
    const geo = arrowGeometry(arrows, R, side);
    mol.arrows = geo.map((g, i) => {
      const A = arrows[i], tie = (e) => (e.bond ? { bond: e.bond.map((x) => idx.get(x)) } : { atom: idx.get(e.atom) });
      return { id: i + 1, kind: g.kind, from: [g.from[0] / R.scale, -g.from[1] / R.scale], to: [g.to[0] / R.scale, -g.to[1] / R.scale], bend: g.sign * O.sweepBend(110), fromOn: tie(A.from), toOn: tie(A.to) };
    });
  }
  copy(O.toCdxml(mol, O.DEFAULT_STYLE), 'CDXML of the reactants' + (arrows.length ? ' with their arrows' : '') + ' (paste into Octet-Draw or ChemDraw)');
}
// MDL RXN (V2000) of what is drawn: one molfile per connected piece, atom maps in the atom block
function molfiles(side) {
  const adj = new Map(side.atoms.map((a) => [a.map, []]));
  side.bonds.forEach((b) => { adj.get(b.a).push(b.b); adj.get(b.b).push(b.a); });
  const seen = new Set(), parts = [];
  for (const a of side.atoms) {
    if (seen.has(a.map)) continue;
    const comp = [], st = [a.map]; seen.add(a.map);
    while (st.length) { const x = st.pop(); comp.push(x); for (const y of adj.get(x)) if (!seen.has(y)) { seen.add(y); st.push(y); } }
    parts.push(new Set(comp));
  }
  const pad = (v, n) => String(v).padStart(n);
  return parts.map((set) => {
    const atoms = side.atoms.filter((a) => set.has(a.map)), ix = new Map(atoms.map((a, i) => [a.map, i + 1]));
    const bonds = side.bonds.filter((b) => set.has(b.a));
    const lines = ['', '  InteractiveRxn', '', `${pad(atoms.length, 3)}${pad(bonds.length, 3)}  0  0  0  0  0  0  0  0999 V2000`];
    atoms.forEach((a) => {
      const mapNo = a.mapNum !== undefined ? a.mapNum : a.map < 10000 ? a.map : 0;
      lines.push(`${(a.x * 1.5).toFixed(4).padStart(10)}${(a.y * 1.5).toFixed(4).padStart(10)}${'0.0000'.padStart(10)} ${a.el.padEnd(3)} 0  0  0  0  0  0  0  0  0${pad(mapNo, 3)}  0  0`);
    });
    bonds.forEach((b) => lines.push(`${pad(ix.get(b.a), 3)}${pad(ix.get(b.b), 3)}${pad(b.order === 1.5 ? 4 : b.order, 3)}  0`));
    const ch = atoms.filter((a) => a.charge);
    for (let i = 0; i < ch.length; i += 8) { const g = ch.slice(i, i + 8); lines.push(`M  CHG${pad(g.length, 3)}${g.map((a) => pad(ix.get(a.map), 4) + pad(a.charge, 4)).join('')}`); }
    const rad = atoms.filter((a) => a.radical);
    for (let i = 0; i < rad.length; i += 8) { const g = rad.slice(i, i + 8); lines.push(`M  RAD${pad(g.length, 3)}${g.map((a) => pad(ix.get(a.map), 4) + pad(a.radical >= 2 ? 3 : 2, 4)).join('')}`); }
    lines.push('M  END');
    return lines.join('\n');
  });
}
function downloadRxn() {
  const cur = V.cur; if (!cur || !cur.flow) return;
  const R = molfiles(cur.flow.reactants), P = molfiles(cur.flow.products);
  const txt = ['$RXN', '', '  InteractiveRxn', `${V.r.id} (${V.src === 'gold' ? 'gold map' : (NAMES[V.src] || V.src) + ' map'})`, `${String(R.length).padStart(3)}${String(P.length).padStart(3)}`, ...[...R, ...P].flatMap((m) => ['$MOL', m])].join('\n') + '\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'chemical/x-mdl-rxnfile' }));
  a.download = `${V.r.id}${V.src === 'gold' ? '' : '_' + V.src}.rxn`; a.click();
}
function wireViewer() {
  $('rv-engine').textContent = octetReady() ? 'Drawn with Octet-Draw’s renderer (Apache-2.0, © Sam Ellis). Arrows: InteractiveRxn’s electron_flow, inferred from the map.' : 'Drawn with the built-in renderer.';
  $('rv-view').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) { V.view = b.dataset.view; vdraw(); } });
  $('rv-src').addEventListener('click', (e) => { const b = e.target.closest('[data-src]'); if (b && !b.disabled) { V.src = b.dataset.src; vdraw(); } });
  $('rv-maps').addEventListener('change', (e) => { V.maps = e.target.checked; vdraw(); });
  $('rv-elec').addEventListener('change', (e) => { V.elec = e.target.checked; vdraw(); });
  $('rv-wrong').addEventListener('change', (e) => { V.wrong = e.target.checked; vdraw(); });
  $('rv-style').addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    setDrawStyle(b.dataset.t);
    try { localStorage.setItem('irxn-style', b.dataset.t); } catch { /* private mode */ }
    [...$('rv-style').children].forEach((x) => x.setAttribute('aria-pressed', x === b));
    vdraw();
  });
  $('rv-play').addEventListener('click', () => { V.anim.playing = !V.anim.playing; if (V.anim.playing && !reduced) loop(); else { V.anim.playing = false; cancelAnimationFrame(V.anim.raf); } syncPlay(); });
  $('rv-t').addEventListener('input', (e) => { V.anim.t = +e.target.value / 100; V.anim.playing = false; syncPlay(); drawMorph(); });
  $('rv-copy').addEventListener('click', () => copy(($('rv-canvas').querySelector('svg') || {}).outerHTML || '', 'SVG'));
  $('rv-cdxml').addEventListener('click', copyCdxml);
  $('rv-rxn').addEventListener('click', downloadRxn);
  $('rv-smi').addEventListener('click', () => copy(V.cur && V.cur.smiles || '', 'Mapped SMILES'));
  let saved = null; try { saved = localStorage.getItem('irxn-style'); } catch { /* */ }
  if (saved && setDrawStyle(saved)) [...$('rv-style').children].forEach((x) => x.setAttribute('aria-pressed', x.dataset.t === saved));
  let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(vdraw, 200); });
}

// ---------- wiring ----------
function wire() {
  ['rx-q', 'rx-bf'].forEach((id) => $(id).addEventListener('input', () => { S.shown = 200; update(); }));
  document.querySelectorAll('[data-set]').forEach((x) => x.addEventListener('change', () => { S.shown = 200; update(); }));
  $('rx-m').addEventListener('change', () => { update(); if (S.sel) select(S.sel); });
  wireViewer();
  $('rx-c').addEventListener('change', () => { drawMap(); drawKey(); });
  $('rx-more').addEventListener('click', () => { S.shown += 200; drawTable(); });
  $('rx-table').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-k]');
    if (th) { const k = th.dataset.k; S.sort = { key: k, dir: S.sort.key === k ? -S.sort.dir : 1 }; drawTable(); return; }
    const tr = e.target.closest('tr[data-id]'); if (tr) select(tr.dataset.id);
  });
  $('rx-csv').addEventListener('click', () => {
    const cols = ['id', 'set', 'bonds_changed', 'heavy_atoms', 'radical', ...S.tools.flatMap((t) => ['all_h', 'heavy', 'centre'].map((x) => `${t}_${x}`)), 'reaction_smiles', 'rinchi', 'smirks_k1'];
    const q = (v) => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
    const lines = [cols.join(','), ...(S.sorted || S.visible).map((r) => [r.id, r.set, r.nbonds, r.heavy, r.radical ? 1 : 0, ...S.tools.flatMap((t) => (r.res[t] || [null, null, null])), r.rxn, r.rinchi, r.smirks && r.smirks.s].map(q).join(','))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = 'interactiverxn_2100_reactions.csv'; a.click();
  });
  // map: hover, click, zoom, pan
  const cv = $('rx-map'), tip = $('rx-tip');
  let drag = null;
  cv.addEventListener('pointermove', (e) => {
    if (drag) { const v = S.view || { k: 1, x: 0, y: 0 }; S.view = { ...v, x: drag.v.x + e.clientX - drag.x, y: drag.v.y + e.clientY - drag.y }; drag.moved = true; drawMap(); return; }
    const [r, x, y] = nearest(e);
    if (r) { tip.hidden = false; tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.textContent = `${r.id} · ${SETS[r.set][0]} · ${nright(r)}/${ndefined(r)} mappers right`; } else tip.hidden = true;
  });
  cv.addEventListener('pointerleave', () => { tip.hidden = true; });
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, v: S.view || { k: 1, x: 0, y: 0 }, moved: false }; });
  window.addEventListener('pointerup', (e) => {
    if (drag && !drag.moved && e.target === cv) { const [r] = nearest(e); if (r) select(r.id); }
    drag = null;
  });
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    const b = cv.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, v = S.view || { k: 1, x: 0, y: 0 };
    const k2 = Math.max(1, Math.min(30, v.k * Math.exp(-e.deltaY * 0.0015)));
    S.view = { k: k2, x: px - (px - v.x) * (k2 / v.k), y: py - (py - v.y) * (k2 / v.k) };
    drawMap();
  }, { passive: false });
  cv.addEventListener('dblclick', () => { S.view = null; drawMap(); });
  window.addEventListener('resize', drawMap);
}
