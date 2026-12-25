// Figures for benchmark.html. Data: data/benchmark.json, data/bench_extra.json, data/mechanisms.json.
import { drawSide, drawArrows, arrowGeometry, sourceAtoms, loadOctet, COLOURS, bondKey } from './mech-render.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const J = (u) => fetch(u).then((r) => r.json());
const SET = { indist: ['Literature (in-dist.)', '#2a5db0'], rgd1: ['RGD1', '#d2722a'], rdb7: ['RDB7', '#8a6bb8'] };
const TOOL = { rxnmapper: 'RXNMapper', rxnmapper_v2: 'RXNMapper v2', localmapper: 'LocalMapper', chython_rxnmap: 'chython', slapmapper: 'SLAPMapper', synkit_aamapper: 'SynKit', aamutils: 'AAMUtils' };
const pct = (r, d = 1) => (100 * r).toFixed(d) + '%';
const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}" style="font-family:var(--sans)">${body}</svg>`;
const T = (x, y, t, a = 'start', cls = '', extra = '') => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="12" fill="#333" ${cls ? `class="${cls}"` : ''} ${extra}>${esc(t)}</text>`;
// end-of-line labels that would collide are pushed apart (min 13 px)
function spread(items) { items.sort((a, b) => a.y - b.y); for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < 13) items[i].y = items[i - 1].y + 13; return items; }
const short = (t) => t.replace(' (RxnMapper action)', '').replace(' 0.4.3', '').replace(' 0.1.5', '').replace(' 1.4', '').replace(' 0.2.0', '').replace(' 1.9.3', '');

let B, X, M;
(async () => {
  await loadOctet();
  [B, X, M] = await Promise.all([J('data/benchmark.json'), J('data/bench_extra.json'), J('data/mechanisms.json')]);
  fig1(); fig2(); fig4(); fig8(); fig9(); fig10(); fig11();
  setMetric('allh');
  // one choice of metric drives Figures 3, 5, 6 and 7; every copy of the switch stays in step
  document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => setMetric(b.dataset.m)));
  toc();
})();

// ---------------------------------------------------------- mechanism drawing (reused from the viewer)
function scheme(f, mode = 'arrows') {
  if (typeof f === 'string') return `<p class="status err">${esc(f)}</p>`;
  let oR = {}, oP = {}, over = null;
  if (mode === 'arrows') { oR = { lpAtoms: sourceAtoms(f.arrows) }; over = (R) => drawArrows(arrowGeometry(f.arrows, R, f.reactants), R); }
  const bR = new Map(), bP = new Map(), dash = new Set();
  f.changes.broken.forEach(([a, b]) => { bR.set(bondKey(a, b), COLOURS.broken); dash.add(bondKey(a, b)); });
  f.changes.formed.forEach(([a, b]) => bP.set(bondKey(a, b), COLOURS.formed));
  f.changes.order.forEach(([a, b]) => { bR.set(bondKey(a, b), COLOURS.order); bP.set(bondKey(a, b), COLOURS.order); });
  Object.assign(oR, { bondColour: bR, bondDash: dash }); Object.assign(oP, { bondColour: bP });
  const R = drawSide(f.reactants, oR), P = drawSide(f.products, oP);
  const ex = over ? 0.9 * R.scale : 0, gap = 70, pad = 16;
  const rW = R.bbox[2] - R.bbox[0], rH = R.bbox[3] - R.bbox[1], pW = P.bbox[2] - P.bbox[0], pH = P.bbox[3] - P.bbox[1];
  const H = Math.max(rH + 2 * ex, pH) + 2 * pad, W = rW + 2 * ex + gap + pW + 2 * pad;
  const rx = pad + ex - R.bbox[0], ry = H / 2 - (R.bbox[1] + R.bbox[3]) / 2, px = pad + 2 * ex + rW + gap - P.bbox[0], py = H / 2 - (P.bbox[1] + P.bbox[3]) / 2;
  const ax = pad + 2 * ex + rW + 12;
  return `<svg viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" role="img" aria-label="Reaction with inferred arrows"><rect width="100%" height="100%" fill="#fff"/><g transform="translate(${rx.toFixed(1)},${ry.toFixed(1)})">${R.svg}${over ? over(R) : ''}</g><line x1="${ax}" y1="${H / 2}" x2="${ax + gap - 32}" y2="${H / 2}" stroke="#111" stroke-width="1.6"/><path d="M${ax + gap - 24} ${H / 2}l-10 -4.5v9z" fill="#111"/><g transform="translate(${px.toFixed(1)},${py.toFixed(1)})">${P.svg}</g></svg>`;
}

function fig1() {
  const da = M.find((m) => m.id === 'diels_alder_butadiene_ethylene');
  if (!da) return;
  $('f1a').innerHTML = scheme(da.flow);
  const t = da.tools.rxnmapper_v2 || da.tools.rxnmapper;
  $('f1b-cap').textContent = (da.tools.rxnmapper_v2 ? 'RXNMapper v2' : 'RXNMapper') + '’s map';
  $('f1b').innerHTML = scheme(t.flow);
}

// ---------------------------------------------------------- fig 2: gold-set composition by b/f class
function fig2() {
  const any = B.by_bf;
  const classes = ['b0f1', 'b1f0', 'b1f1', 'b0f2', 'b2f0', 'b1f2', 'b2f1', 'b2f2', 'b1f3', 'b3f1', 'b0f3', 'b3f0', 'b0f4', 'b4f0', 'b+f≥5'];
  const sets = ['indist', 'rgd1', 'rdb7'];
  const tid = Object.keys(any.rgd1 || {})[0];
  const counts = Object.fromEntries(sets.map((s) => [s, Object.fromEntries(Object.entries((any[s] || {})[tid] || {}).map(([c, v]) => [c, v.n]))]));
  const used = classes.filter((c) => sets.some((s) => counts[s][c]));
  const W = 760, rowH = 26, H = 40 + used.length * rowH, x0 = 90;
  const max = Math.max(...sets.flatMap((s) => used.map((c) => (counts[s][c] || 0) / B.gold_sets[s].n)));
  const colW = (W - x0 - 20) / 3;
  let body = sets.map((s, i) => T(x0 + i * colW, 18, `${SET[s][0]} (n=${B.gold_sets[s].n})`, 'start', '', 'font-weight="600"')).join('');
  used.forEach((c, j) => {
    const y = 30 + j * rowH;
    body += T(x0 - 10, y + 15, c, 'end', '', 'font-family="var(--mono)"');
    sets.forEach((s, i) => {
      const n = counts[s][c] || 0, f = n / B.gold_sets[s].n, w = (colW - 50) * f / max;
      body += `<rect x="${x0 + i * colW}" y="${y + 4}" width="${w.toFixed(1)}" height="${rowH - 8}" rx="3" fill="${SET[s][1]}" opacity=".85"><title>${SET[s][0]} ${c}: ${n}</title></rect>${n ? T(x0 + i * colW + w + 4, y + 16, n) : ''}`;
    });
  });
  $('f2').innerHTML = svg(W, H, body, 'Gold set composition by bonds broken and formed');
}


// ---------------------------------------------------------- shared metric switch (Figures 3, 5, 6, 7)
let METRIC = 'allh';
const MNAME = { allh: 'exact map, all atoms with H', exact: 'exact map, heavy atoms', center: 'reaction centre' };
const MKEY = { allh: 'all_h', exact: 'heavy', center: 'centre' }; // keys in the re-run scores
const RERUN = { atommap: 'AtomMap (Grzybowski)', rxnmapper_v2: 'RXNMapper v2', localmapper_202403: 'LocalMapper', 'rxnmapper_0.5.0': 'RXNMapper 0.5.0', rxnutils: 'rxnutils', agavechem: 'AgaveChem', chytorch: 'Chytorch-RxnMap', indigo: 'Indigo automap' };
const RCOL = { atommap: '#b3261e', rxnmapper_v2: '#d2722a', localmapper_202403: '#1f8a4c', 'rxnmapper_0.5.0': '#2a5db0', rxnutils: '#7da7e6', agavechem: '#8a6bb8', chytorch: '#b8860b', indigo: '#6b6b6b' };
function setMetric(m) {
  METRIC = m;
  document.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.m === m));
  fig3(m); fig5(); fig6(); fig7();
}
const tw = () => X.three_ways || {};
// ---------------------------------------------------------- fig 3: dot + CI per tool per set
function wilson(k, n) {
  if (!n) return [0, 0];
  const z = 1.96, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
const SET3 = { ...SET, c42: ['42 curated, mixed', '#8a8f98'] };
function fig3(metric) {
  // metric: 'allh' (every atom, H included) | 'exact' (heavy atoms) | 'center' (reaction centre)
  const grp = (fam) => (/ml-/.test(fam) ? 'Learned (neural) mappers' : /hybrid/.test(fam) ? 'Hybrid' : 'Wrappers');
  const ci = (o) => ({ k: o.k, n: o.n, rate: o.n ? o.k / o.n : 0, ci95: wilson(o.k, o.n) });
  const rows = [];
  const TW = X.three_ways || {};
  const RERUN3 = { 'rxnmapper_0.5.0': ['RXNMapper 0.5.0', 'ml-transformer', 'Learned (neural) mappers'], rxnmapper_v2: ['RXNMapper v2', 'ml-transformer', 'Learned (neural) mappers'], localmapper_202403: ['LocalMapper (2024-03 model)', 'ml-gnn', 'Learned (neural) mappers'], chytorch: ['Chytorch-RxnMap', 'ml-transformer', 'Learned (neural) mappers'], agavechem: ['AgaveChem', 'hybrid (neural + template)', 'Hybrid'], rxnutils: ['rxnutils', 'toolkit wrapper', 'Wrappers'], atommap: ['AtomMap (Grzybowski)', 'rules + graph', 'Rule- and graph-based toolkits'], indigo: ['Indigo automap', 'rule / graph based', 'Rule- and graph-based toolkits'] };
  const TS = (TW.summary || TW);
  if (metric === 'allh') {
    for (const [id, [name, fam, group]] of Object.entries(RERUN3)) {
      if (!TS[id]) continue;
      rows.push({ name, family: fam + ' · re-run', group, sets: Object.fromEntries(['rgd1', 'rdb7'].map((s) => [s, ci(TS[id][s].all_h)])) });
    }
  } else {
    B.tools.forEach((t) => rows.push({ name: short(t.tool), family: t.family, group: grp(t.family), sets: Object.fromEntries(['indist', 'rgd1', 'rdb7'].filter((s) => t[s]).map((s) => [s, metric === 'center' ? (t[s].center_scoped || t[s].center) : t[s].exact])) }));
    if (metric === 'exact') {
      const tk = (o) => ({ k: o.exact, n: o.n, rate: o.exact / o.n, ci95: wilson(o.exact, o.n) });
      const names = { 'indigo-default': 'Indigo automap', 'indigo-permissive': 'Indigo automap (permissive)', rdt: 'RDT (Reaction Decoder Tool)' };
      for (const t of Object.keys(names)) {
        const sets = {};
        if (X.rgd1_400 && X.rgd1_400[t]) sets.rgd1 = { ...tk(X.rgd1_400[t]), sample: true };
        if (X.curated42 && X.curated42[t]) sets.c42 = tk(X.curated42[t]);
        rows.push({ name: names[t], family: 'rule / graph based', group: 'Rule- and graph-based toolkits', sets });
      }
    } else if (TS.indigo) {
      rows.push({ name: 'Indigo automap', family: 'rule / graph based · re-run', group: 'Rule- and graph-based toolkits', sets: Object.fromEntries(['rgd1', 'rdb7'].map((s) => [s, ci(TS.indigo[s].centre)])) });
    }
    if (TS.atommap) {
      const k = metric === 'center' ? 'centre' : 'heavy';
      rows.push({ name: 'AtomMap (Grzybowski)', family: 'rules + graph · run Nov 2026', group: 'Rule- and graph-based toolkits', sets: Object.fromEntries(['indist', 'rgd1', 'rdb7'].filter((s) => TS.atommap[s] && TS.atommap[s][k]).map((s) => [s, { ...ci(TS.atommap[s][k]), circular: s === 'indist' }])) });
    }
  }
  const order = ['Learned (neural) mappers', 'Hybrid', 'Wrappers', 'Rule- and graph-based toolkits'];
  rows.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
  const W = 820, rowH = 46, x0 = 250, x1 = W - 30, PX = (r) => x0 + r * (x1 - x0);
  let y = 54, body = '', lastGroup = '';
  const head = { allh: 'Share of reactions whose map is right for every atom, hydrogens included', exact: 'Share of reactions whose atom map is exactly right (every heavy atom)', center: 'Share of reactions whose reaction centre is right (the same atoms change)' }[metric];
  const notes = {
    allh: 'Mappers map heavy atoms only; hydrogens are placed the way the app places them, then every hydrogen must start and end on the same atoms as in gold. Ceiling for a perfect heavy-atom map: 85% on RGD1, 96% on RDB7 (Section 6). Needs gold that labels its hydrogens (RGD1, RDB7), so not the literature set. All eight tools were re-run in Nov 2026 with their maps kept (the first run kept none); the re-runs closely reproduce the first run’s heavy-atom numbers. AtomMap is the Grzybowski group’s mapper (Jaworski et al. 2019).',
    exact: 'Heavy atoms only; hydrogens and symmetric atoms may swap. Hollow dots: a 400-step RGD1 sample. Dashed dot: the literature set comes from the AtomMap paper, so that point is not an independent test.',
    center: 'Over the reactions where gold has a centre (the original run’s gold normaliser left 367 RGD1, 78 RDB7 and 149 literature golds without one; fixed). Indigo and AtomMap scored with the fix; RDT and permissive Indigo were not re-scored. Dashed dot: the literature set comes from the AtomMap paper, so that point is not an independent test.',
  };
  const fn = $('f3-note'); if (fn) fn.textContent = notes[metric];
  body += T(x0, 16, head, 'start', '', 'font-weight="600"');
  for (let g = 0; g <= 10; g += 2) body += T(PX(g / 10), 40, g * 10 + '%', 'middle', '', 'fill="#888"');
  const gridTop = 46;
  let rowsSvg = '';
  rows.forEach((t) => {
    if (t.group !== lastGroup) { rowsSvg += T(12, y + 14, t.group.toUpperCase(), 'start', '', 'font-size="10.5" font-weight="700" fill="#2a5db0" letter-spacing=".06em"'); y += 22; lastGroup = t.group; }
    rowsSvg += T(x0 - 14, y + 6, t.name, 'end', '', 'font-weight="600"') + T(x0 - 14, y + 20, t.family, 'end', '', 'fill="#888" font-size="11"');
    const present = Object.keys(SET3).filter((s) => t.sets[s]);
    present.forEach((s, k) => {
      const o = t.sets[s];
      const yy = y + (k - (present.length - 1) / 2) * 9 + 6;
      rowsSvg += `<line x1="${PX(o.ci95[0])}" y1="${yy}" x2="${PX(o.ci95[1])}" y2="${yy}" stroke="${SET3[s][1]}" stroke-width="2.2" stroke-opacity=".55"/><circle cx="${PX(o.rate)}" cy="${yy}" r="4.8" fill="${SET3[s][1]}"${o.circular ? ' fill-opacity=".25" stroke-dasharray="2 2" stroke="' + SET3[s][1] + '" stroke-width="1.5"' : ''}${o.sample ? ' fill-opacity=".35" stroke="' + SET3[s][1] + '" stroke-width="1.5"' : ''}><title>${esc(t.name)} · ${SET3[s][0]}${o.sample ? ' (400-step sample)' : ''}${o.circular ? ' (this gold set comes from the AtomMap paper: not an independent test)' : ''}: ${pct(o.rate)} (${o.k}/${o.n}); 95% interval ${pct(o.ci95[0])}–${pct(o.ci95[1])}</title></circle>`;
    });
    y += rowH;
  });
  for (let g = 0; g <= 10; g += 2) body += `<line x1="${PX(g / 10)}" y1="${gridTop}" x2="${PX(g / 10)}" y2="${y - 10}" stroke="${g === 0 ? '#ccc' : '#eee'}"/>`;
  body += rowsSvg;
  const used = new Set(rows.flatMap((r) => Object.keys(r.sets)));
  const leg = [['indist', 'Literature set (Jaworski) · n = 500 · in-distribution'], ['rgd1', 'RGD1 elementary steps · n = 1,200 (hollow: 400-step sample)'], ['rdb7', 'RDB7 elementary steps · n = 400'], ['c42', '42 curated reactions, mixed · toolkits only']];
  leg.filter(([s]) => used.has(s)).forEach(([s, l], i) => { const lx = 12 + (i % 2) * 400, ly = y + 6 + Math.floor(i / 2) * 20; body += `<circle cx="${lx + 5}" cy="${ly}" r="5" fill="${SET3[s][1]}"/>${T(lx + 16, ly + 4, l)}`; });
  $('f3').innerHTML = svg(W, y + 50, body, 'Accuracy by tool and gold set, with 95% intervals');
}

// ---------------------------------------------------------- fig 4: slope in -> off distribution
function fig4() {
  const W = 760, H = 330, xs = [170, 400, 630], y = (r) => 300 - (r - 0.5) / 0.4 * 270;
  const sets = ['indist', 'rgd1', 'rdb7'];
  let body = sets.map((s, i) => T(xs[i], 18, SET[s][0], 'middle', '', 'font-weight="600"')).join('');
  for (let g = 5; g <= 9; g++) body += `<line x1="120" y1="${y(g / 10)}" x2="${W - 40}" y2="${y(g / 10)}" stroke="#eee"/>${T(110, y(g / 10) + 4, g * 10 + '%', 'end')}`;
  const pal = ['#2a5db0', '#d2722a', '#1f8a4c', '#8a6bb8', '#b3261e', '#6b6b6b'];
  const labs = [];
  B.tools.forEach((t, i) => {
    const pts = sets.map((s, k) => (t[s] ? [xs[k], y(t[s].exact.rate)] : null));
    body += `<polyline points="${pts.filter(Boolean).map((p) => p.join(',')).join(' ')}" fill="none" stroke="${pal[i]}" stroke-width="2"/>`;
    pts.forEach((p, k) => { if (p) body += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${pal[i]}"><title>${short(t.tool)} · ${SET[sets[k]][0]}: ${pct(t[sets[k]].exact.rate)}</title></circle>`; });
    if (pts[2]) labs.push({ x: pts[2][0] + 10, y: pts[2][1] + 4, t: short(t.tool), c: pal[i] });
  });
  spread(labs).forEach((l) => { body += T(l.x, l.y, l.t, 'start', '', `fill="${l.c}"`); });
  $('f4').innerHTML = svg(W + 60, H, body, 'Exact-map rate from in- to off-distribution');
}

// ---------------------------------------------------------- fig 5: accuracy vs bond-change class (RGD1)
function fig5() {
  const groups = [['1 bond', ['b0f1', 'b1f0']], ['2', ['b1f1', 'b0f2', 'b2f0']], ['3', ['b1f2', 'b2f1', 'b0f3', 'b3f0']], ['4', ['b2f2', 'b1f3', 'b3f1', 'b0f4', 'b4f0']], ['5+', ['b+f≥5']]];
  const W = 760, H = 320, x0 = 90, x1 = W - 170, y = (r) => 290 - r * 260, X = (i) => x0 + i * (x1 - x0) / (groups.length - 1);
  let body = '';
  for (let g = 0; g <= 10; g += 2) body += `<line x1="${x0}" y1="${y(g / 10)}" x2="${x1}" y2="${y(g / 10)}" stroke="#eee"/>${T(x0 - 8, y(g / 10) + 4, g * 10 + '%', 'end')}`;
  groups.forEach(([n], i) => { body += T(X(i), 310, n + (i ? ' bonds' : ''), 'middle'); });
  const pal = ['#2a5db0', '#d2722a', '#1f8a4c', '#8a6bb8', '#b3261e', '#6b6b6b'];
  // series: [label, colour, cell(c) -> {k,n} | undefined, dashed]
  const series = [];
  const BB = tw().by_bf_rgd1 || {};
  if (METRIC === 'exact') {
    const d = B.by_bf.rgd1 || {};
    B.tools.forEach((t, i) => { if (d[t.id]) series.push([short(t.tool), pal[i], (c) => d[t.id][c], false]); });
    if (BB.atommap) series.push(['AtomMap (Grzybowski)', '#111', (c) => BB.atommap[c] && BB.atommap[c].heavy, true]);
  } else {
    for (const id of Object.keys(RERUN)) if (BB[id]) series.push([RERUN[id], RCOL[id], (c) => BB[id][c] && BB[id][c][MKEY[METRIC]], false]);
  }
  const ns = [], labs5 = [];
  series.forEach(([name, col, cell, dash], si) => {
    const pts = groups.map(([, cs], gi) => { let k = 0, n = 0; cs.forEach((c) => { const o = cell(c); if (o) { k += o.k; n += o.n; } }); if (si === 0) ns.push(n); return n ? [X(gi), y(k / n), k, n] : null; });
    body += `<polyline points="${pts.filter(Boolean).map((p) => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="${col}" stroke-width="2"${dash ? ' stroke-dasharray="5 3"' : ''}/>`;
    pts.forEach((p) => { if (p) body += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${col}"><title>${esc(name)}: ${pct(p[2] / p[3])} (${p[2]}/${p[3]})</title></circle>`; });
    const last = pts.filter(Boolean).pop();
    if (last) labs5.push({ x: x1 + 10, y: last[1] + 4, t: name, c: col });
  });
  spread(labs5).forEach((l) => { body += T(l.x, l.y, l.t, 'start', '', `fill="${l.c}"`); });
  body += T(x0, 16, `${MNAME[METRIC]} · n per group: ` + ns.join(' · '), 'start', '', 'fill="#888"');
  $('f5').innerHTML = svg(W, H + 20, body, 'Accuracy by number of bonds changed, RGD1: ' + MNAME[METRIC]);
  const note = $('f5-note');
  if (note) note.textContent = METRIC === 'exact' ? 'Six mappers from the original run, plus AtomMap (dashed), run Nov 2026.' : 'All eight tools, re-run in Nov 2026.';
}

// ---------------------------------------------------------- fig 6: pairwise agreement + agree/disagree correctness
function fig6() {
  const note = $('f6-note');
  if (METRIC === 'exact') { if (note) note.textContent = 'Six mappers from the original run.'; return fig6stored(); }
  const A = (tw().agreement || {}).rgd1 || {}, ids = Object.keys(RERUN).filter((id) => (tw().summary || {})[id]);
  const pair = (a, b) => A[`${a}|${b}`] || A[`${b}|${a}`];
  const c = ids.length > 5 ? 46 : 60, x0 = 150, y0 = 30;
  let body = '';
  ids.forEach((a, i) => {
    body += T(x0 - 8, y0 + i * c + c / 2 + 4, RERUN[a], 'end');
    body += `<text transform="translate(${x0 + i * c + c / 2},${y0 + ids.length * c + 10}) rotate(35)" font-size="11" fill="#333">${esc(RERUN[a])}</text>`;
    ids.forEach((b, j) => {
      const v = a === b ? null : pair(a, b), r = v ? v.agree / v.n : 1;
      const col = a === b ? '#f3f3f1' : `rgba(42,93,176,${Math.max(0.08, (0.1 + 0.9 * (r - 0.4) / 0.6)).toFixed(2)})`;
      body += `<rect x="${x0 + j * c}" y="${y0 + i * c}" width="${c - 2}" height="${c - 2}" fill="${col}"><title>${RERUN[a]} vs ${RERUN[b]}: ${v ? pct(r) + ` (${v.agree}/${v.n})` : '—'}</title></rect>${v ? T(x0 + j * c + c / 2 - 1, y0 + i * c + c / 2 + 4, Math.round(100 * r), 'middle', '', `fill="${r > 0.7 ? '#fff' : '#111'}" font-size="11"`) : ''}`;
    });
  });
  // pooled over every pair: tool A right (under this metric) when its partner agrees / disagrees
  const k = MKEY[METRIC], pool = { a: { k: 0, n: 0 }, d: { k: 0, n: 0 } };
  for (const v of Object.values(A)) { const ra = v.right_if_agree[k], rd = v.right_if_disagree[k]; if (ra) { pool.a.k += ra.k; pool.a.n += ra.n; } if (rd) { pool.d.k += rd.k; pool.d.n += rd.n; } }
  const rate = (o) => ({ ...o, rate: o.n ? o.k / o.n : 0 });
  const bx = x0 + ids.length * c + 70;
  const bar = (yy, o, lab, col) => `${T(bx, yy - 6, lab)}<rect x="${bx}" y="${yy}" width="${(200 * o.rate).toFixed(1)}" height="26" rx="4" fill="${col}"/>${T(bx + 200 * o.rate + 6, yy + 18, pct(o.rate) + `  (${o.k.toLocaleString()}/${o.n.toLocaleString()})`)}`;
  body += T(bx, y0 + 8, `A tool is right (${MNAME[METRIC]}), given its partner…`, 'start', '', 'font-weight="600"') + bar(y0 + 40, rate(pool.a), 'agrees', '#1f8a4c') + bar(y0 + 110, rate(pool.d), 'disagrees', '#c2372b');
  $('f6').innerHTML = svg(bx + 440, y0 + ids.length * c + 100, body, 'Pairwise agreement on RGD1, and correctness given agreement');
  if (note) note.textContent = `${ids.length} tools re-run in Nov 2026. Agreement means the same heavy-atom map; correctness is judged by the metric chosen above. rxnutils wraps RXNMapper, so that pair is not two independent votes.`;
}
function fig6stored() {
  const P = B.pairwise.rgd1, ids = B.tools.map((t) => t.id), name = Object.fromEntries(B.tools.map((t) => [t.id, short(t.tool)]));
  const c = 52, x0 = 120, y0 = 30;
  let body = '';
  ids.forEach((a, i) => {
    body += T(x0 - 8, y0 + i * c + c / 2 + 4, name[a], 'end');
    body += `<text transform="translate(${x0 + i * c + c / 2},${y0 + ids.length * c + 10}) rotate(35)" font-size="11" fill="#333">${esc(name[a])}</text>`;
    ids.forEach((b, j) => {
      const v = a === b ? null : (P[a] && P[a][b]);
      const r = v ? v.rate : 1;
      const col = a === b ? '#f3f3f1' : `rgba(42,93,176,${(0.1 + 0.9 * (r - 0.4) / 0.6).toFixed(2)})`;
      body += `<rect x="${x0 + j * c}" y="${y0 + i * c}" width="${c - 2}" height="${c - 2}" fill="${col}"><title>${name[a]} vs ${name[b]}: ${v ? pct(r) + ` (${v.k}/${v.n})` : '—'}</title></rect>${v ? T(x0 + j * c + c / 2 - 1, y0 + i * c + c / 2 + 4, Math.round(100 * r), 'middle', '', `fill="${r > 0.7 ? '#fff' : '#111'}" font-size="11"`) : ''}`;
    });
  });
  const A = B.agreement.rgd1, bx = x0 + ids.length * c + 70;
  const bar = (yy, o, lab, col) => `${T(bx, yy - 6, lab)}<rect x="${bx}" y="${yy}" width="${(200 * o.rate).toFixed(1)}" height="26" rx="4" fill="${col}"/>${T(bx + 200 * o.rate + 6, yy + 18, pct(o.rate) + `  (${o.k.toLocaleString()}/${o.n.toLocaleString()})`)}`;
  body += T(bx, y0 + 8, 'A tool is right, given its partner…', 'start', '', 'font-weight="600"') + bar(y0 + 40, A.tool_correct_when_pair_agrees, 'agrees', '#1f8a4c') + bar(y0 + 110, A.tool_correct_when_pair_disagrees, 'disagrees', '#c2372b');
  $('f6').innerHTML = svg(bx + 420, y0 + ids.length * c + 90, body, 'Pairwise agreement on RGD1, and correctness given agreement');
}

// ---------------------------------------------------------- fig 7: coverage vs precision of gates
function fig7() {
  const C = B.consensus.rgd1, TS = tw().summary || {}, A = (tw().agreement || {}).rgd1 || {}, k = MKEY[METRIC];
  const solo = (id) => { const o = TS[id] && TS[id].rgd1[k]; return o && [`${RERUN[id]} alone`, 1, o.k / o.n, `${o.k}/${o.n}`]; };
  const gate = (key, lab) => { const v = A[key]; const o = v && v.right_if_agree[k]; return o && [lab, v.agree / v.n, o.k / o.n, `${o.k}/${o.n}`]; };
  let pts;
  if (METRIC === 'exact') {
    pts = [
      ['RXNMapper v2 alone', 1, 874 / 1200, '874/1200'],
      ['v2 ∧ LocalMapper agree', 855 / 1200, 732 / 855, '732/855'],
      ['all six unanimous', C.unanimous_and_correct.n / 1200, C.unanimous_and_correct.rate, `${C.unanimous_and_correct.k}/${C.unanimous_and_correct.n}`],
      ['majority vote', 1, C.majority_vote_correct.rate, `${C.majority_vote_correct.k}/${C.majority_vote_correct.n}`],
      solo('atommap'), gate('atommap|localmapper_202403', 'AtomMap ∧ LocalMapper agree'),
    ].filter(Boolean);
  } else {
    pts = [solo('rxnmapper_v2'), solo('atommap'), gate('localmapper_202403|rxnmapper_v2', 'RXNMapper v2 ∧ LocalMapper agree'), gate('atommap|localmapper_202403', 'AtomMap ∧ LocalMapper agree'), gate('atommap|rxnmapper_v2', 'AtomMap ∧ RXNMapper v2 agree')].filter(Boolean);
  }
  const lo = Math.min(0.6, Math.floor(10 * Math.min(...pts.map((p) => p[2]))) / 10);
  const W = 760, H = 330, x0 = 70, x1 = W - 40, y0 = 290, X = (v) => x0 + v * (x1 - x0), Y = (v) => y0 - (v - lo) / (1 - lo) * 260;
  let body = '';
  for (let g = 0; g <= 10; g += 2) body += `<line x1="${X(g / 10)}" y1="${Y(lo)}" x2="${X(g / 10)}" y2="${Y(1)}" stroke="#eee"/>${T(X(g / 10), y0 + 16, g * 10 + '%', 'middle')}`;
  for (let g = Math.round(lo * 10); g <= 10; g++) body += `<line x1="${x0}" y1="${Y(g / 10)}" x2="${x1}" y2="${Y(g / 10)}" stroke="#eee"/>${T(x0 - 8, Y(g / 10) + 4, g * 10 + '%', 'end')}`;
  body += T((x0 + x1) / 2, y0 + 34, 'coverage: share of RGD1 steps given a map', 'middle', '', 'fill="#666"') + `<text transform="translate(18,${(Y(lo) + Y(1)) / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="#666">right among those mapped (${MNAME[METRIC]})</text>`;
  const cols = ['#6b6b6b', '#1f8a4c', '#2a5db0', '#8a6bb8', '#b3261e', '#d2722a'];
  // numbered dots + a key in the empty lower-left corner: the dots crowd together near 70-100% coverage
  pts.forEach(([n, cov, prec, kn], i) => {
    body += `<g><circle cx="${X(cov)}" cy="${Y(prec)}" r="9" fill="${cols[i]}"/>${T(X(cov), Y(prec) + 4, i + 1, 'middle', '', 'fill="#fff" font-size="10.5" font-weight="700"')}<title>${n}: ${pct(prec)} right (${kn}), coverage ${pct(cov, 0)}</title></g>`;
    const ky = Y(lo) - 18 - (pts.length - 1 - i) * 18;
    body += `<circle cx="${x0 + 18}" cy="${ky - 4}" r="7" fill="${cols[i]}"/>${T(x0 + 18, ky, i + 1, 'middle', '', 'fill="#fff" font-size="9.5" font-weight="700"')}${T(x0 + 32, ky, `${n}: ${pct(prec)} right, ${pct(cov, 0)} kept (${kn})`, 'start', '', `fill="${cols[i]}" font-weight="600"`)}`;
  });
  $('f7').innerHTML = svg(W, H + 20, body, 'Coverage versus precision of agreement gates: ' + MNAME[METRIC]);
  const note = $('f7-note');
  if (note) note.textContent = METRIC === 'exact' ? 'Grey to purple: the original six-mapper run. Red and orange: AtomMap, run Nov 2026.' : 'Tools re-run in Nov 2026. A gate keeps a map only when the two tools agree.';
}

// ---------------------------------------------------------- fig 8: hydrogen study
function fig8() {
  const Hs = X.hydrogen_study; if (!Hs) { $('f8').textContent = 'Run examples/hydrogen_study first.'; return; }
  const names = { e2sn2: 'E2/SN2 (manual maps)', lograte: 'log-rate (Grzybowski maps)', rad6re: 'Rad-6-RE (Grzybowski maps)', rdb7: 'RDB7', rgd1: 'RGD1' };
  const keys = ['pass', 'undercount', 'different', 'implicit_error'], lab = { pass: 'pass', undercount: 'undercount', different: 'wrong H', implicit_error: 'refused' };
  const col = { pass: '#1f8a4c', undercount: '#c2372b', different: '#de8f21', implicit_error: '#6b6b6b' };
  const order = ['e2sn2', 'lograte', 'rad6re', 'rdb7', 'rgd1'].filter((k) => Hs[k]);
  const W = 760, rowH = 40, x0 = 200, x1 = W - 70, H = 40 + order.length * rowH;
  let body = keys.map((k, i) => `<rect x="${x0 + i * 120}" y="6" width="12" height="12" rx="3" fill="${col[k]}"/>${T(x0 + 18 + i * 120, 16, lab[k])}`).join('');
  order.forEach((d, j) => {
    const o = Hs[d], n = o.n_scored, y = 34 + j * rowH;
    body += T(x0 - 10, y + 16, names[d], 'end') + T(x0 - 10, y + 29, `n = ${n}`, 'end', '', 'fill="#888" font-size="11"');
    let x = x0;
    keys.forEach((k) => {
      const v = (o.outcomes[k] || 0) / n, w = v * (x1 - x0);
      if (w > 0) body += `<rect x="${x.toFixed(1)}" y="${y + 4}" width="${w.toFixed(1)}" height="24" fill="${col[k]}"><title>${names[d]} · ${lab[k]}: ${o.outcomes[k] || 0}/${n}</title></rect>`;
      x += w;
    });
    body += T(x1 + 8, y + 21, pct(o.pass_rate), 'start', '', 'font-weight="600"');
  });
  $('f8').innerHTML = svg(W, H, body, 'Bond changes recovered with implicit hydrogens');
  const g = X.gold_side_controls;
  if (g) {
    $('h-pub').textContent = `${pct(g.gold_center_analysable_as_published.rate)} (${g.gold_center_analysable_as_published.k.toLocaleString()}/${g.gold_center_analysable_as_published.n.toLocaleString()})`;
    $('h-norm').textContent = `${pct(g.gold_center_analysable_after_H_normalisation.rate)} (${g.gold_center_analysable_after_H_normalisation.k.toLocaleString()})`;
  }
}

function fig9() {
  const ex = M.find((m) => m.set === 'hstudy' && /undercount/.test(m.name) && /RGD1/.test(m.name)) || M.find((m) => m.set === 'hstudy' && /FAIL/.test(m.name));
  if (!ex) return;
  $('f9a').innerHTML = scheme(ex.flow);
  $('f9b').innerHTML = scheme(ex.tools.implicit_h.flow);
  const ne = typeof ex.flow === 'string' ? 0 : ex.flow.arrows.length, ni = typeof ex.tools.implicit_h.flow === 'string' ? 0 : ex.tools.implicit_h.flow.arrows.length;
  $('f9cap').innerHTML = `<b>Figure 9.</b> ${esc(ex.name.replace(' — FAIL: undercount', ''))}: ${esc(ex.note)}. Drawn with hydrogens explicit, the step has ${ne} arrows. With hydrogens implicit, the counts on each atom miss part of the hydrogen movement, so only ${ni} arrows are inferred. The step looks simpler than it is.`;
}

// ---------------------------------------------------------- fig 10: per-reaction pass/fail heatmap
function fig10() {
  const rows = M.filter((m) => m.set === 'curated' || m.set === 'radical');
  const tools = Object.keys(TOOL);
  let html = `<table class="heat"><tr><th class="l">Reaction</th><th class="l">split</th>${tools.map((t) => `<th>${TOOL[t]}</th>`).join('')}</tr>`;
  rows.forEach((r) => {
    const off = r.set === 'radical' || /pyrolysis|combustion|pericyclic/.test(r.domain);
    html += `<tr><td class="l">${esc(r.name)}</td><td class="l small">${off ? 'off' : 'in'}</td>${tools.map((t) => { const v = r.tools[t]; return v ? `<td class="${v.same ? 'y' : 'n'}" data-r="${r.id}" data-t="${t}" tabindex="0" role="button" aria-label="${esc(r.name)}, ${TOOL[t]}: ${v.same ? 'correct' : 'wrong'}">${v.same ? '✓' : '✗'}</td>` : '<td>·</td>'; }).join('')}</tr>`;
  });
  html += `<tr><th class="l">correct</th><th></th>${tools.map((t) => { const vs = rows.map((r) => r.tools[t]).filter(Boolean); return `<th>${vs.filter((v) => v.same).length}/${vs.length}</th>`; }).join('')}</tr></table>`;
  $('f10').innerHTML = html;
  const show = (rid, t) => {
    const r = M.find((m) => m.id === rid), v = r.tools[t];
    $('f10pair').innerHTML = `<div><div class="cap">${esc(r.name)} — hand-checked</div>${scheme(r.flow)}</div><div><div class="cap ${v.same ? 'ok' : 'bad'}">${TOOL[t]} — ${v.same ? 'same map ✓' : 'different map ✗'}</div>${scheme(v.flow)}</div>`;
  };
  $('f10').addEventListener('click', (e) => { const c = e.target.closest('[data-t]'); if (c) show(c.dataset.r, c.dataset.t); });
  $('f10').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const c = e.target.closest('[data-t]'); if (c) show(c.dataset.r, c.dataset.t); } });
  show('diels_alder_butadiene_ethylene', 'slapmapper');
}

// ---------------------------------------------------------- fig 11: Indigo / RDT
function fig11() {
  const groups = [['42 curated (mixed)', X.curated42], ['400 RGD1 steps', X.rgd1_400]];
  const W = 760, x0 = 200, x1 = W - 90;
  let body = '', y = 14;
  groups.forEach(([g, d]) => {
    body += T(10, y + 12, g, 'start', '', 'font-weight="600"'); y += 20;
    Object.entries(d).forEach(([t, o]) => {
      const r = o.exact / o.n, v = o.valid / o.n;
      body += T(x0 - 10, y + 15, t, 'end') + `<rect x="${x0}" y="${y + 3}" width="${(v * (x1 - x0)).toFixed(1)}" height="18" fill="#e8e8e4"><title>valid ${o.valid}/${o.n}</title></rect><rect x="${x0}" y="${y + 3}" width="${(r * (x1 - x0)).toFixed(1)}" height="18" fill="#2a5db0"><title>exact ${o.exact}/${o.n}</title></rect>${T(x1 + 6, y + 16, `${pct(r)} exact`)}`;
      y += 28;
    });
    y += 8;
  });
  body += `<rect x="${x0}" y="${y}" width="12" height="12" fill="#2a5db0"/>${T(x0 + 18, y + 10, 'exact')}<rect x="${x0 + 90}" y="${y}" width="12" height="12" fill="#e8e8e4"/>${T(x0 + 108, y + 10, 'valid output (complete, balanced)')}`;
  $('f11').innerHTML = svg(W, y + 20, body, 'Indigo and RDT accuracy');
}

function toc() {
  const links = [...document.querySelectorAll('.toc a')];
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-30% 0px -60% 0px' });
  document.querySelectorAll('.lesson section').forEach((s) => io.observe(s));
}
