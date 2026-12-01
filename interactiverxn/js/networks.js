// Network explorer: one data model, six views (docs/network-view-modes.md).
import { csvToNetwork } from './csv.js';
import { viewer3d } from './formats.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SIDE = new Set(['O', '[H][H]', 'O=C=O', '[HH]', 'O=O', 'N#N', '[H]', '[OH]', 'C=O', 'CC(=O)O']);

const MODES = [
  ['paper', 'Paper', 'Publication scheme: columns by steps from the source, structures, barriers, cheapest path.'],
  ['flow', 'Flow', 'Layered flow; edge width = net rate at the chosen time.'],
  ['matrix', 'Matrix', 'Species × reactions; scales to hundreds of reactions.'],
  ['ego', 'Neighbourhood', 'One species, what makes it and what it makes.'],
  ['energy', 'Energy', 'Reaction-coordinate profile along the selected path.'],
  ['force', 'Force', 'The original interactive export: drag and zoom.'],
];

const S = { view: {}, moved: {}, styleName: 'acs', fluxEl: 'C', nets: [], net: null, mode: 'paper', src: null, tgt: null, sel: null, depth: 4, frame: null, thr: 0.25, mono: false, hideSide: true, dep: { css: '', svg: {} }, playing: false, raf: 0, rdkit: null };
let onMech = null;

export async function initNetworks({ loadJSON, getRDKit, showMechanismFor }) {
  onMech = showMechanismFor;
  S.load = loadJSON; S.getRDKit = getRDKit;
  const ex = await loadJSON('data/networks_full.json');
  S.nets = [
    ...ex.map((n) => ({ ...n, kind: 'example', dep: 'examples' })),
    { id: 'gri30', name: 'GRI-Mech 3.0', description: 'Natural-gas combustion: 53 species, 325 reactions, with a Cantera ignition run.', kind: 'mechanism', file: 'data/mech_gri30.json', dep: 'gri30' },
    { id: 'ndodecane', name: 'n-Dodecane (Reitz)', description: 'Diesel surrogate: 100 species, 553 reactions; 64 species have no structure.', kind: 'mechanism', file: 'data/mech_ndodecane.json', dep: 'ndodecane' },
    { id: 'askcos_aspirin', name: 'ASKCOS: aspirin', description: 'Retrosynthesis search graph (MCTS), 268 reactions.', kind: 'retro', dep: 'askcos_aspirin' },
    { id: 'askcos_ibuprofen', name: 'ASKCOS: ibuprofen', description: 'Retrosynthesis search graph, 391 reactions.', kind: 'retro', dep: 'askcos_ibuprofen' },
    { id: 'askcos_paracetamol', name: 'ASKCOS: paracetamol', description: 'Retrosynthesis search graph, 272 reactions.', kind: 'retro', dep: 'askcos_paracetamol' },
  ];
  S.enzymes = await loadJSON('data/enzymes.json').catch(() => null);
  renderSources();
  $('nx-modes').innerHTML = MODES.map(([k, n, d]) => `<button type="button" data-mode="${k}" aria-pressed="${k === S.mode}" title="${esc(d)}">${n}</button>`).join('');
  $('nx-modes').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) { S.mode = b.dataset.mode; render(); } });
  $('nx-sources').addEventListener('click', (e) => { const b = e.target.closest('[data-net]'); if (b) open(b.dataset.net); });
  $('nx-depth').addEventListener('input', (e) => { S.depth = +e.target.value; $('nx-depthv').textContent = S.depth; render(); });
  $('nx-thr').addEventListener('input', (e) => { S.thr = +e.target.value / 100; render(); });
  $('nx-el').addEventListener('change', (e) => { S.fluxEl = e.target.value; render(); });
  $('nx-mono').addEventListener('change', (e) => { S.mono = e.target.checked; render(); });
  $('nx-side').addEventListener('change', (e) => { S.hideSide = e.target.checked; render(); });
  $('nx-time').addEventListener('input', (e) => { S.frame = +e.target.value; stop(); render(); });
  $('nx-play').addEventListener('click', () => (S.playing ? stop() : play()));
  $('nx-find').addEventListener('change', findSpecies);
  $('nx-copy').addEventListener('click', async () => { const svg = $('nx-canvas').querySelector('svg'); if (!svg) return; try { await navigator.clipboard.writeText(svg.outerHTML); note('SVG copied.'); } catch { note('Copy is blocked here.'); } });
  $('nx-canvas').addEventListener('click', (e) => {
    if (S.justDragged) { S.justDragged = false; return; }
    const n = e.target.closest('[data-sp]'), r = e.target.closest('[data-rx]');
    if (n) selectSpecies(n.dataset.sp);
    else if (r) selectReaction(r.dataset.rx);
  });
  // pan (drag the background), zoom (wheel / pinch), move a species (drag it)
  const cv = $('nx-canvas');
  let drag = null, raf = 0;
  cv.addEventListener('pointerdown', (e) => {
    const svgEl = e.target.closest('svg.nx-svg'); if (!svgEl || e.button !== 0) return;
    const node = ['paper', 'flow'].includes(S.mode) ? e.target.closest('[data-sp]') : null;
    drag = { x: e.clientX, y: e.clientY, node: node && node.dataset.sp, moved: false, v: { ...(S.view[vkey()] || { x: 0, y: 0, k: 1 }) } };
    drag.pid = e.pointerId; // capture only once a drag starts, so a plain click still reaches the species or arrow under it
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) { try { cv.setPointerCapture(drag.pid); } catch { /* pointer already gone */ } }
    drag.moved = true;
    if (drag.node) {
      const k = (S.view[vkey()] || { k: 1 }).k, m = (S.moved[vkey()] = S.moved[vkey()] || {});
      const prev = m[drag.node] || [0, 0];
      m[drag.node] = [prev[0] + dx / k, prev[1] + dy / k];
      drag.x = e.clientX; drag.y = e.clientY;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => render(true));
    } else {
      S.view[vkey()] = { ...drag.v, x: drag.v.x + dx, y: drag.v.y + dy };
      const g = cv.querySelector('g.vp'); if (g) g.setAttribute('transform', `translate(${S.view[vkey()].x},${S.view[vkey()].y}) scale(${S.view[vkey()].k})`);
    }
  });
  cv.addEventListener('pointerup', () => { if (drag && drag.moved) S.justDragged = true; drag = null; });
  cv.addEventListener('wheel', (e) => {
    const svgEl = e.target.closest('svg.nx-svg'); if (!svgEl) return;
    e.preventDefault();
    const b = svgEl.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
    const v = S.view[vkey()] || { x: 0, y: 0, k: 1 }, k2 = Math.max(0.15, Math.min(4, v.k * Math.exp(-e.deltaY * 0.0015)));
    S.view[vkey()] = { k: k2, x: px - (px - v.x) * (k2 / v.k), y: py - (py - v.y) * (k2 / v.k) };
    const g = svgEl.querySelector('g.vp'); if (g) g.setAttribute('transform', `translate(${S.view[vkey()].x},${S.view[vkey()].y}) scale(${k2})`);
  }, { passive: false });
  $('nx-fit').addEventListener('click', () => {
    const svgEl = cv.querySelector('svg.nx-svg'); if (!svgEl || !S.content) return;
    const b = svgEl.getBoundingClientRect(), kAll = Math.min(1.5, b.width / S.content.w, b.height / S.content.h);
    // A tall scheme squeezed to fit its height is unreadable: fit the width instead, pinned to the top, and let the reader pan down.
    const k = kAll < 0.45 ? Math.min(1.5, b.width / S.content.w) : kAll;
    S.view[vkey()] = { k, x: (b.width - S.content.w * k) / 2, y: k === kAll ? (b.height - S.content.h * k) / 2 : 8 };
    render();
  });
  $('nx-reset').addEventListener('click', () => { delete S.moved[vkey()]; delete S.view[vkey()]; render(); });
  $('nx-styles').addEventListener('click', (e) => { const b = e.target.closest('[data-style]'); if (b) { S.styleName = b.dataset.style; [...$('nx-styles').children].forEach((x) => x.setAttribute('aria-pressed', x === b)); render(); } });
  $('nx-canvas').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const n = e.target.closest('[data-sp]'), r = e.target.closest('[data-rx]');
    if (n || r) { e.preventDefault(); if (n) selectSpecies(n.dataset.sp); else selectReaction(r.dataset.rx); }
  });
  $('nx-detail').addEventListener('click', (e) => {
    const ez = e.target.closest('[data-enz],[data-enzg]');
    if (ez) {
      const V = S.enzView, enz = S.enzymes.steps[(S.net.rx.get(S.sel.rx) || {}).label];
      if (ez.dataset.enz === 'site' || ez.dataset.enz === 'plddt') { V.colour = ez.dataset.enz; ez.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === ez)); }
      if (ez.dataset.enz === 'zoom') V.zoom = ez.checked;
      if (ez.dataset.enzg) { const k = ez.dataset.enzg; if (V.off.has(k)) V.off.delete(k); else V.off.add(k); ez.setAttribute('aria-pressed', !V.off.has(k)); }
      if (enz) drawEnzyme(enz);
      return;
    }
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'src') { S.src = b.dataset.id; S.tgt = null; render(); }
    if (b.dataset.act === 'tgt') { S.tgt = b.dataset.id; render(); }
    if (b.dataset.act === 'ego') { S.mode = 'ego'; render(); }
    if (b.dataset.act === 'mech' && onMech) onMech(S.net.rx.get(b.dataset.id));
  });
  // CSV
  $('nx-file').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) loadCSV(await f.text(), f.name); });
  $('nx-pastego').addEventListener('click', () => loadCSV($('nx-paste').value, 'Pasted CSV'));
  $('nx-sample').addEventListener('click', async () => { const t = await (await fetch('data/sample_network.csv')).text(); $('nx-paste').value = t; loadCSV(t, 'sample_network.csv'); });
  const drop = $('nx-drop');
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', async (e) => { const f = e.dataTransfer.files[0]; if (f) loadCSV(await f.text(), f.name); });
  window.addEventListener('resize', () => { clearTimeout(S.rt); S.rt = setTimeout(render, 150); });
  await open('glycolysis');
}

function renderSources() {
  $('nx-sources').innerHTML = S.nets.map((n) => `<button type="button" class="net" data-net="${n.id}" aria-pressed="${!!(S.net && S.net.id === n.id)}"><b>${esc(n.name)}</b><small>${esc(n.description || '')}</small><span class="tag">${{ example: 'example', mechanism: 'kinetics', retro: 'retrosynthesis', csv: 'your CSV' }[n.kind]}</span></button>`).join('');
}

async function open(id) {
  stop();
  const n = S.nets.find((x) => x.id === id);
  $('nx-status').textContent = 'Loading ' + n.name + '…';
  if (n.kind === 'mechanism' && !n.reactions) {
    const d = await S.load(n.file);
    Object.assign(n, {
      species: d.species.map((s) => ({ id: String(s.id), label: s.label, smiles: s.smiles, formula: s.formula, hf: s.hf })),
      reactions: d.reactions.map((r) => ({ id: 'r' + r.i, label: r.eq, r: r.r.map(String), p: r.p.map(String), rc: r.rc, pc: r.pc, rev: r.rev, ea: r.ea, dh: r.dh, kind: r.kind, smiles: r.smiles })),
      sim: d.sim, counts: d.counts,
    });
  }
  if (n.kind === 'retro' && !n.reactions) {
    const all = await S.load('data/retro.json');
    const d = all.find((x) => x.id === n.id);
    Object.assign(n, { species: d.network.species, reactions: d.network.reactions.map((r) => ({ ...r, barrier: null })), paths: d.paths, target: d.target, stats: d.stats });
  }
  if (n.kind === 'example') n.reactions.forEach((r) => { r.barrier = r.barrier ?? null; });
  S.dep = n.dep ? await S.load(`data/dep_${n.dep}.json`).catch(() => ({ css: '', svg: {} })) : { css: '', svg: {} };
  if (S.dep.css && !document.getElementById('dep-css-' + n.dep)) {
    const st = document.createElement('style'); st.id = 'dep-css-' + n.dep; st.textContent = S.dep.css; document.head.appendChild(st);
  }
  S.net = n; index(n);
  S.sel = null; S.tgt = null;
  S.src = defaultSource(n);
  S.frame = n.sim ? Math.max(0, n.sim.frames.findIndex((f) => f.t >= n.sim.ignition_s)) : null;
  $('nx-timerow').hidden = !n.sim;
  if (n.sim) { $('nx-time').max = n.sim.frames.length - 1; $('nx-time').value = S.frame; }
  $('nx-find-list').innerHTML = n.species.slice(0, 600).map((s) => `<option value="${esc(s.label)}">`).join('');
  renderSources();
  $('nx-status').textContent = summary(n);
  render();
}

function summary(n) {
  const base = `${n.species.length} species, ${n.reactions.length} reactions.`;
  if (n.counts) return base + ' Mechanism index: ' + n.counts + '.';
  if (n.kind === 'retro') return base + ` ${n.stats.total_paths} complete routes found by the search; purchasable precursors are outlined green.`;
  return base;
}

function index(n) {
  n.sp = new Map(n.species.map((s) => [s.id, s]));
  n.rx = new Map(n.reactions.map((r) => [r.id, r]));
  n.cons = new Map(n.species.map((s) => [s.id, []]));
  n.prod = new Map(n.species.map((s) => [s.id, []]));
  n.reactions.forEach((r, j) => { r.j = j; r.r.forEach((s) => n.cons.get(s) && n.cons.get(s).push(r)); r.p.forEach((s) => n.prod.get(s) && n.prod.get(s).push(r)); });
}

function defaultSource(n) {
  if (n.kind === 'mechanism') { const f = n.species.find((s) => s.label.toLowerCase() === (n.sim.fuel || '').toLowerCase()); return f ? f.id : n.species[0].id; }
  if (n.kind === 'retro') return n.target;
  const src = n.species.filter((s) => (n.prod.get(s.id) || []).length === 0 && !SIDE.has(s.smiles));
  return (src.sort((a, b) => (n.cons.get(b.id).length - n.cons.get(a.id).length))[0] || n.species[0]).id;
}

// direction of a reaction now: by the sign of its net rate when there is one
function q(r) {
  if (!S.net.sim || S.frame == null) return null;
  return S.net.sim.frames[S.frame].q[r.j];
}
function oriented(r) {
  const v = q(r);
  if (v != null && v < 0) return { from: r.p, to: r.r };
  return { from: r.r, to: r.p };
}
const qmag = (r) => { const v = q(r); return v == null ? null : Math.abs(v); };

function barrierOf(r) {
  if (r.barrier != null) return { v: r.barrier, unit: '', what: 'barrier' };
  if (r.ea != null) return { v: r.ea, unit: ' kJ/mol', what: 'Ea' };
  return null;
}

// BFS over the oriented graph from the source (retro graphs: target -> precursors)
function depths(src) {
  const n = S.net, d = new Map([[src, 0]]);
  const queue = [src];
  while (queue.length) {
    const s = queue.shift(), k = d.get(s);
    if (k >= S.depth) continue;
    const outs = n.kind === 'retro' ? n.prod.get(s) || [] : [...(n.cons.get(s) || []), ...(n.prod.get(s) || []).filter((r) => r.rev || (q(r) ?? 0) < 0)];
    for (const r of outs) {
      const o = n.kind === 'retro' ? { from: r.p, to: r.r } : oriented(r);
      let from = o.from, to = o.to;
      if (!from.includes(s) && r.rev && to.includes(s)) { from = o.to; to = o.from; }
      if (!from.includes(s)) continue;
      for (const t of to) if (!d.has(t)) { d.set(t, k + 1); queue.push(t); }
    }
  }
  return { d };
}

// cheapest path src -> tgt: cost = barrier (else 1 per step); retro: cost = 1 - plausibility
function cheapest(src, tgt) {
  const n = S.net, dist = new Map([[src, 0]]), prev = new Map(), done = new Set();
  const pq = [[0, src]];
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [c, s] = pq.shift();
    if (done.has(s)) continue; done.add(s);
    if (s === tgt) break;
    const outs = n.kind === 'retro' ? n.prod.get(s) || [] : [...(n.cons.get(s) || []), ...(n.prod.get(s) || []).filter((r) => r.rev)];
    for (const r of outs) {
      const fwd = n.kind === 'retro' ? r.r : (r.r.includes(s) ? r.p : r.r);
      const b = barrierOf(r);
      const w = n.kind === 'retro' ? 1 - (r.plausibility ?? 0.5) + 0.01 : b ? Math.max(0, b.v) + 1 : 1;
      for (const t of fwd) {
        if (c + w < (dist.get(t) ?? Infinity)) { dist.set(t, c + w); prev.set(t, { s, r }); pq.push([c + w, t]); }
      }
    }
  }
  if (!prev.has(tgt)) return null;
  const steps = []; let t = tgt;
  while (t !== src) { const p = prev.get(t); steps.unshift({ from: p.s, to: t, r: p.r }); t = p.s; }
  return steps;
}

// ---------------------------------------------------------------- drawing helpers
function dep(s, w, h) {
  const svg = s.smiles && S.dep.svg[s.smiles];
  if (svg) return svg.replace('<svg', `<svg class="dep" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"`).replace(/ width='\d+px' height='\d+px'/, '');
  if (S.rdkit && s.smiles) {
    try {
      const m = S.rdkit.get_mol(s.smiles);
      if (m) { const out = m.get_svg(Math.round(w), Math.round(h)); m.delete(); return out.replace(/<rect[^>]*>(<\/rect>)?/, '').replace(/<\?xml[^>]*>/, '').replace('<svg', `<svg x="${-w / 2}" y="${-h / 2}"`); }
    } catch { /* label instead */ }
  }
  return null;
}
const heavy = (s) => (s.smiles ? (s.smiles.replace(/\[H\]/g, '').match(/Cl|Br|[BCNOSPFI]|[cnops]/g) || []).length : 0);
const rampB = (t) => { // barrier colour: low (dark blue) -> high (amber)
  const a = [37, 72, 160], b = [222, 143, 33];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
};
const vkey = () => S.net.id + ':' + S.mode;
function frame(body, w, h, label) {
  S.content = { w, h };
  if (!S.view[vkey()]) { // first look: shrink a wide scheme to the panel width, but never past legibility
    const cw = ($('nx-canvas') && $('nx-canvas').clientWidth) || w, k = Math.max(0.5, Math.min(1, (cw - 16) / w));
    S.view[vkey()] = { k, x: Math.max(8, (cw - w * k) / 2), y: 8 };
  }
  const v = S.view[vkey()];
  const vh = Math.max(420, Math.min(h + 20, 720));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${vh}" role="group" aria-label="${esc(label)} — drag to pan, scroll to zoom, drag a species to move it" class="nx-svg${S.mono ? ' mono' : ''} st-${S.styleName}"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs><rect class="bg" width="100%" height="100%" fill="#fff"/><g class="vp" transform="translate(${v.x},${v.y}) scale(${v.k})">${body}</g></svg>`;
}
// positions moved by hand, per network and view
function nudged(pos) {
  const m = S.moved[vkey()];
  if (m) for (const [sid, [dx, dy]] of Object.entries(m)) { const p = pos.get(sid); if (p) pos.set(sid, [p[0] + dx, p[1] + dy]); }
  return pos;
}

function render(quiet) {
  const n = S.net; if (!n) return;
  [...$('nx-modes').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === S.mode));
  $('nx-modehelp').textContent = MODES.find((m) => m[0] === S.mode)[2];
  $('nx-paperopts').hidden = !['paper', 'flow'].includes(S.mode);
  $('nx-thrrow').hidden = !(S.mode === 'flow' && n.sim);
  if (n.sim && S.frame != null) { const f = n.sim.frames[S.frame]; $('nx-tlabel').textContent = `t = ${fmtT(f.t)} · T = ${Math.round(f.T)} K${Math.abs(f.t - n.sim.ignition_s) / n.sim.ignition_s < 0.15 ? ' · ignition' : ''}`; }
  const canvas = $('nx-canvas');
  let html = '';
  try {
    html = { paper, flow, matrix, ego, energy, force }[S.mode]();
  } catch (e) { console.error(e); html = `<p class="status err" style="padding:24px">${esc(e.message)}</p>`; }
  if (S.mode !== 'matrix') canvas.innerHTML = html;
  if (S.mode === 'force') refitForce(canvas);
  if (!S.playing && !quiet) { canvas.classList.remove('enter'); void canvas.offsetWidth; canvas.classList.add('enter'); }
  detail();
}
const fmtT = (t) => (t < 1e-3 ? (t * 1e6).toFixed(0) + ' µs' : t < 1 ? (t * 1e3).toFixed(2) + ' ms' : t.toFixed(2) + ' s');

// ---------------------------------------------------------------- 1. Paper
function paper() {
  const n = S.net, { d } = depths(S.src);
  const path = S.tgt ? cheapest(S.src, S.tgt) : null;
  const onPath = new Set(path ? path.flatMap((st) => [st.from, st.to]) : []);
  const pathRx = new Set(path ? path.map((st) => st.r.id) : []);
  const cols = [];
  for (const [s, k] of d) {
    const sp = n.sp.get(s);
    if (!sp || (S.hideSide && k > 0 && SIDE.has(sp.smiles) && !onPath.has(s))) continue;
    (cols[k] = cols[k] || []).push(s);
  }
  const cap = n.kind === 'mechanism' ? 24 : 12;
  const score = (s) => { const rs = [...(n.cons.get(s) || []), ...(n.prod.get(s) || [])]; const m = rs.map(qmag).filter((x) => x != null); return (onPath.has(s) ? 1e9 : 0) + (m.length ? Math.max(...m) : rs.length); };
  let hidden = 0;
  cols.forEach((c, i) => { if (c && c.length > cap) { c.sort((a, b) => score(b) - score(a)); hidden += c.length - cap; cols[i] = c.slice(0, cap); } });
  const W = n.kind === 'mechanism' ? 104 : 150, H = n.kind === 'mechanism' ? 92 : 112, gx = 150, gy = 18;
  const pos = new Map();
  function bary(s) {
    const ps = [...(n.prod.get(s) || []), ...(n.cons.get(s) || [])].flatMap((r) => [...r.r, ...r.p]).filter((x) => pos.has(x));
    return ps.length ? ps.reduce((t, x) => t + pos.get(x)[1], 0) / ps.length : 1e6;
  }
  cols.forEach((c, k) => {
    if (!c) return;
    if (k > 0) c.sort((a, b) => bary(a) - bary(b));
    c.forEach((s, i) => pos.set(s, [60 + k * (W + gx) + W / 2, 50 + i * (H + gy) + H / 2]));
  });
  nudged(pos);
  const maxRows = Math.max(1, ...cols.filter(Boolean).map((c) => c.length));
  const Wt = 60 + cols.length * (W + gx), Ht = 70 + maxRows * (H + gy);
  const bars = n.reactions.map(barrierOf).filter(Boolean).map((b) => b.v);
  const bmin = Math.min(...bars), bmax = Math.max(...bars);
  let edges = '', labels = '';
  const seen = new Set(), labelled = {};
  for (const r of n.reactions) {
    const o = n.kind === 'retro' ? { from: r.p, to: r.r } : oriented(r);
    const a = o.from.find((s) => pos.has(s) && (!S.hideSide || !SIDE.has(n.sp.get(s).smiles) || onPath.has(s)));
    if (!a) continue;
    for (const b of o.to) {
      if (!pos.has(b) || d.get(b) <= d.get(a) || seen.has(a + '>' + b)) continue;
      seen.add(a + '>' + b);
      const [x0, y0] = pos.get(a), [x1, y1] = pos.get(b);
      const sx = x0 + W / 2 + 4, ex = x1 - W / 2 - 6, mx = (sx + ex) / 2;
      const B = barrierOf(r);
      const hot = pathRx.has(r.id);
      const col = S.mono ? '#111' : B && bars.length > 1 ? rampB((B.v - bmin) / (bmax - bmin || 1)) : '#555';
      const fade = path && !hot ? ' opacity="0.25"' : '';
      // tree line: out of the parent, along a shared trunk, into the child
      const tx = sx + 22;
      edges += `<path data-rx="${esc(r.id)}" class="hit" d="M${sx} ${y0}H${tx}V${y1}H${ex}" fill="none" stroke="transparent" stroke-width="14"/>`;
      edges += `<path data-rx="${esc(r.id)}" tabindex="0" class="edge${hot ? ' hot' : ''}" d="M${sx} ${y0}H${tx}V${y1}H${ex}" fill="none" stroke="${col}" stroke-width="${hot ? 3.2 : 1.5}" stroke-linejoin="round" marker-end="url(#ah)"${fade}><title>${esc(r.label)}${B ? ` · ${B.what} ${B.v}${B.unit}` : ''}</title></path>`;
      const co = o.from.filter((s) => s !== a).map((s) => n.sp.get(s)).filter(Boolean).map((s) => s.label).slice(0, 2);
      const txt = B ? `${B.what === 'Ea' ? 'Ea ' : ''}${B.v}` : (n.kind === 'retro' ? r.label : (() => { const t = String(r.label).replace(/^\d+\.\s*/, ''); return t.length > 17 ? t.slice(0, 16) + '…' : t; })());
      const ly = y1 - 6, mx2 = (tx + ex) / 2 + 4;
      // several parents can feed one child along the same last segment: label it once
      const into = (labelled[b] = labelled[b] || { n: 0, v: [], x: mx2, y: ly, fade, hot: false, at: labels.length });
      into.n++; if (B) into.v.push(B.v); into.hot = into.hot || hot;
      if (into.n > 1) continue;
      labels += `<g data-into="${esc(b)}"${fade}><text x="${mx2}" y="${ly}" text-anchor="middle" class="elab${hot ? ' hot' : ''}">${esc(txt)}</text>${co.length ? `<text x="${mx2}" y="${ly + 20}" text-anchor="middle" class="elab co">+ ${esc(co.join(' + ').slice(0, 26))}</text>` : ''}</g>`;
    }
  }
  for (const L of Object.values(labelled)) L.merged = L.n > 1;
  if (Object.values(labelled).some((L) => L.merged)) {
    const tmp = document.createElement('div'); tmp.innerHTML = `<svg>${labels}</svg>`;
    for (const [b, L] of Object.entries(labelled)) {
      if (!L.merged) continue;
      const g = [...tmp.querySelectorAll('g[data-into]')].find((e) => e.getAttribute('data-into') === b); if (!g) continue;
      const lo = L.v.length ? Math.min(...L.v) : null, hi = L.v.length ? Math.max(...L.v) : null;
      const r0 = (v) => Math.round(v);
      g.innerHTML = `<text x="${L.x}" y="${L.y}" text-anchor="middle" class="elab${L.hot ? ' hot' : ''}">×${L.n}</text>${lo === null ? '' : `<text x="${L.x}" y="${L.y + 20}" text-anchor="middle" class="elab co">Ea ${lo === hi ? r0(lo) : r0(lo) + '–' + r0(hi)}</text>`}<title>${L.n} reactions feed this species; Ea range in kJ/mol</title>`;
    }
    labels = tmp.firstChild.innerHTML;
  }
  let nodes = '';
  for (const [s, [x, y]] of pos) {
    const sp = n.sp.get(s);
    const pic = dep(sp, W - 6, H - 20);
    const isSel = S.sel && S.sel.sp === s, isSrc = s === S.src, isTgt = s === S.tgt;
    const fade = path && !onPath.has(s) ? ' opacity="0.3"' : '';
    const ring = sp.stock ? '#1f8a4c' : isTgt ? '#c2372b' : isSrc ? '#2a5db0' : isSel ? '#111' : '#e2e2df';
    const sub = pic ? sp.label : (sp.formula && sp.formula !== sp.label ? sp.formula : '');
    nodes += `<g class="node" data-sp="${esc(s)}" tabindex="0" role="button" aria-label="${esc(sp.label)}" transform="translate(${x},${y})"${fade}><rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" rx="8" fill="#fff" stroke="${ring}" stroke-width="${ring === '#e2e2df' ? 1 : 2}"/>${pic ? `<g transform="translate(0,-9)">${pic}</g>` : `<text y="2" text-anchor="middle" class="nlabel big">${esc(sp.label.slice(0, 16))}</text>`}<text y="${H / 2 - 6}" text-anchor="middle" class="nlabel">${esc(sub.slice(0, 22))}</text><title>${esc(sp.label)}${sp.smiles ? ' · ' + esc(sp.smiles) : ''}</title></g>`;
  }
  const head = cols.map((c, k) => (c ? `<text x="${60 + k * (W + gx) + W / 2}" y="26" text-anchor="middle" class="colhead">${k === 0 ? (n.kind === 'retro' ? 'target' : 'source') : (n.kind === 'retro' ? k + ' step' + (k > 1 ? 's' : '') + ' back' : 'step ' + k)}</text>` : '')).join('');
  const foot = [];
  if (hidden) foot.push(`${hidden} more species beyond ${cap} per column are hidden (kept: the ${n.sim ? 'fastest' : 'most connected'}).`);
  if (bars.length) foot.push(`Arrow colour: ${n.kind === 'mechanism' ? 'Arrhenius Ea (kJ/mol) — a fitted parameter, not a transition-state energy' : 'barrier from your data'}, low${S.mono ? '' : ' (blue)'} to high${S.mono ? '' : ' (amber)'}.`);
  foot.push(path ? `Heavy line: cheapest route to ${esc(n.sp.get(S.tgt).label)} (${path.length} steps, by ${bars.length ? 'summed barriers' : n.kind === 'retro' ? '1 − plausibility' : 'fewest steps'}).` : (S.tgt ? 'No route from the source to that species.' : 'Click a species, then “Route to here”, to highlight the cheapest path.'));
  $('nx-foot').innerHTML = foot.map((x) => `<span>${x}</span>`).join('');
  return frame(head + edges + labels + nodes, Math.max(Wt, 400), Math.max(Ht, 200), 'Paper-style reaction scheme');
}

// ---------------------------------------------------------------- 2. Flow
function flow() {
  const n = S.net, { d } = depths(S.src);
  const layers = [];
  const far = Math.max(...d.values()) + 1;
  for (const s of n.species) {
    if (S.hideSide && SIDE.has(s.smiles) && s.id !== S.src) continue;
    const k = d.has(s.id) ? d.get(s.id) : far;
    (layers[k] = layers[k] || []).push(s.id);
  }
  const E = new Map();
  const fr = n.sim && S.frame != null ? n.sim.frames[S.frame] : null;
  if (fr && fr.flux && S.fluxEl !== 'rates' && fr.flux[S.fluxEl]) {
    // Cantera ReactionPathDiagram: net flux of one element between two species
    for (const [ai, bi, v] of fr.flux[S.fluxEl]) {
      const [a, b] = v >= 0 ? [String(ai), String(bi)] : [String(bi), String(ai)];
      const rs = n.reactions.filter((r) => (r.r.includes(a) && r.p.includes(b)) || (r.p.includes(a) && r.r.includes(b)));
      E.set(a + '>' + b, { a, b, w: Math.abs(v), rs: rs.length ? rs : [{ id: '', label: `${S.fluxEl} flux` }] });
    }
  } else for (const r of n.reactions) {
    const o = n.kind === 'retro' ? { from: r.p, to: r.r } : oriented(r), w = qmag(r);
    for (const a of o.from) for (const b of o.to) {
      if (a === b) continue;
      const k = a + '>' + b, e = E.get(k) || { a, b, w: 0, rs: [] };
      e.w = Math.max(e.w, w ?? 1); e.rs.push(r); E.set(k, e);
    }
  }
  let edges = [...E.values()];
  const wmax = Math.max(...edges.map((e) => e.w)), wmin = Math.min(...edges.map((e) => e.w));
  if (n.sim) edges = edges.filter((e) => (e.w - wmin) / (wmax - wmin || 1) >= S.thr);
  let used = new Set(edges.flatMap((e) => [e.a, e.b])); used.add(S.src);
  // keep each column readable: at most 14 species, the most abundant (or most connected) first
  const CAP = 14; let capped = 0;
  const weight = (s) => (n.sim ? (n.sim.frames[S.frame].drgep ? n.sim.frames[S.frame].drgep[+s] : n.sim.frames[S.frame].x[+s]) : (n.cons.get(s).length + n.prod.get(s).length));
  layers.forEach((L) => { if (!L) return; const live = L.filter((s) => used.has(s)); if (live.length > CAP) { live.sort((a, b) => weight(b) - weight(a)).slice(CAP).forEach((s) => { if (s !== S.src) { used.delete(s); capped++; } }); } });
  edges = edges.filter((e) => used.has(e.a) && used.has(e.b));
  const pos = new Map(), colW = 150, rowH = 34;
  layers.forEach((L, k) => L && L.filter((s) => used.has(s)).forEach((s, i) => pos.set(s, [70 + k * colW, 40 + i * rowH])));
  for (let sweep = 0; sweep < 2; sweep++) {
    layers.forEach((L, k) => {
      if (!L || !k) return;
      const live = L.filter((s) => used.has(s));
      const by = (s) => { const ps = edges.filter((e) => e.b === s && pos.has(e.a)).map((e) => pos.get(e.a)[1]); return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : 1e6; };
      live.sort((a, b) => by(a) - by(b)).forEach((s, i) => pos.set(s, [70 + k * colW, 40 + i * rowH]));
    });
  }
  nudged(pos);
  const H = 60 + Math.max(0, ...[...pos.values()].map((p) => p[1])), W = 140 + layers.length * colW;
  let svg = '';
  for (const e of edges.sort((x, y) => x.w - y.w)) {
    if (!pos.has(e.a) || !pos.has(e.b)) continue;
    const [x0, y0] = pos.get(e.a), [x1, y1] = pos.get(e.b);
    const t = (e.w - wmin) / (wmax - wmin || 1);
    const w = n.sim ? 0.5 + 4.5 * t : 1.4;
    const bend = x1 <= x0 ? 40 : 0, mx = (x0 + x1) / 2;
    const col = S.mono ? '#111' : n.sim ? `rgba(42,93,176,${(0.25 + 0.7 * t).toFixed(2)})` : '#8a8f98';
    if (e.rs[0].id) svg += `<path data-rx="${esc(e.rs[0].id)}" class="hit" d="M${x0 + 30} ${y0}C${mx} ${y0 - bend} ${mx} ${y1 - bend} ${x1 - 34} ${y1}" fill="none" stroke="transparent" stroke-width="12"/>`;
    svg += `<path ${e.rs[0].id ? `data-rx="${esc(e.rs[0].id)}"` : ''} d="M${x0 + 30} ${y0}C${mx} ${y0 - bend} ${mx} ${y1 - bend} ${x1 - 34} ${y1}" fill="none" stroke="${col}" stroke-width="${w.toFixed(2)}" marker-end="url(#ah)"><title>${esc(e.rs.map((r) => r.label).slice(0, 3).join(' | '))}</title></path>`;
  }
  for (const [s, [x, y]] of pos) {
    const sp = n.sp.get(s), xf = n.sim ? n.sim.frames[S.frame].x[+s] : null;
    const isSel = S.sel && S.sel.sp === s;
    const fill = s === S.src ? '#2a5db0' : isSel ? '#111' : '#fff', tc = s === S.src || isSel ? '#fff' : '#111';
    const lab = sp.label.length > 11 ? sp.label.slice(0, 10) + '…' : sp.label;
    const glow = xf != null ? ` style="filter:drop-shadow(0 0 ${Math.max(0, (xf + 6) * 1.5).toFixed(1)}px rgba(222,143,33,.9))"` : '';
    svg += `<g data-sp="${esc(s)}" tabindex="0" role="button" class="node" transform="translate(${x},${y})"><rect x="-34" y="-11" width="68" height="22" rx="11" fill="${fill}" stroke="#111" stroke-width="1"${glow}/><text y="4" text-anchor="middle" class="nlabel" fill="${tc}">${esc(lab)}</text><title>${esc(sp.label)}${xf != null ? ` · mole fraction 1e${xf}` : ''}</title></g>`;
  }
  const hiddenE = E.size - edges.length;
  $('nx-foot').innerHTML = `<span>Columns: steps from ${esc(n.sp.get(S.src).label)}; last column: not reached within the depth.</span>${n.sim ? `<span>${S.fluxEl !== 'rates' && fr && fr.flux ? `Edge width and colour: net flux of element ${S.fluxEl} from one species to the other at this time, from Cantera’s ReactionPathDiagram (log scale)` : 'Edge width and colour: log |net rate of progress| of the fastest reaction linking the two species at this time'}; glow: mole fraction. ${hiddenE} weaker links hidden by the threshold.</span>` : ''}${capped ? `<span>${capped} less ${n.sim ? 'important (pyMARS DRGEP)' : 'connected'} species hidden (14 per column at most).</span>` : ''}`;
  return frame(svg, Math.max(W, 400), Math.max(H, 200), 'Layered flow diagram');
}

// ---------------------------------------------------------------- 3. Matrix (canvas)
function matrix() {
  const n = S.net;
  const rows = n.species.slice().sort((a, b) => ((n.cons.get(b.id).length + n.prod.get(b.id).length) - (n.cons.get(a.id).length + n.prod.get(a.id).length)));
  const cols = n.reactions.slice();
  if (n.sim) cols.sort((a, b) => (qmag(b) ?? 0) - (qmag(a) ?? 0));
  const cell = Math.max(5, Math.min(14, Math.floor((($('nx-canvas').clientWidth || 900) - 140) / cols.length)));
  const W = 130 + cols.length * cell, H = 30 + rows.length * cell;
  const el = $('nx-canvas');
  el.innerHTML = `<div class="mx-wrap"><canvas id="nx-cv" width="${Math.round(W * devicePixelRatio)}" height="${Math.round(H * devicePixelRatio)}" style="width:${W}px;height:${H}px" role="img" aria-label="Species by reactions matrix"></canvas><div id="nx-tip" class="tip" hidden></div></div>`;
  const cv = $('nx-cv'), g = cv.getContext('2d');
  g.scale(devicePixelRatio, devicePixelRatio);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.font = `${Math.min(11, Math.max(8, cell))}px system-ui,sans-serif`; g.fillStyle = '#333'; g.textAlign = 'right';
  const ri = new Map(rows.map((s, i) => [s.id, i]));
  rows.forEach((s, i) => { if (cell >= 9 || i % Math.ceil(9 / cell) === 0) g.fillText(s.label.slice(0, 18), 124, 30 + i * cell + cell * 0.9); });
  const qs = cols.map(qmag).filter((x) => x != null), qmax = Math.max(...qs, 1), qmin = Math.min(...qs, 0);
  cols.forEach((r, j) => {
    const x = 130 + j * cell, a = qmag(r), t = a == null ? 1 : (a - qmin) / (qmax - qmin || 1);
    const sign = q(r) ?? 1;
    const paint = (sid, consumed) => {
      if (!ri.has(sid)) return;
      const c = (consumed === sign >= 0) ? [42, 93, 176] : [222, 120, 33];
      g.fillStyle = S.mono ? `rgba(17,17,17,${0.15 + 0.85 * t})` : `rgba(${c.join(',')},${0.12 + 0.88 * t})`;
      g.fillRect(x, 30 + ri.get(sid) * cell, cell - (cell > 4 ? 1 : 0), cell - (cell > 4 ? 1 : 0));
    };
    r.r.forEach((s) => paint(s, true)); r.p.forEach((s) => paint(s, false));
    if (S.sel && S.sel.rx === r.id) { g.strokeStyle = '#111'; g.strokeRect(x - 0.5, 29.5, cell, rows.length * cell); }
  });
  if (S.sel && S.sel.sp && ri.has(S.sel.sp)) { g.strokeStyle = '#111'; g.strokeRect(129.5, 30 + ri.get(S.sel.sp) * cell - 0.5, cols.length * cell, cell); }
  const hit = (ev) => { const b = cv.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top; const j = Math.floor((x - 130) / cell), i = Math.floor((y - 30) / cell); return { r: cols[j], s: rows[i], x, y, inCols: x >= 130 }; };
  cv.addEventListener('mousemove', (ev) => {
    const h = hit(ev), tip = $('nx-tip');
    if (!h.r || !h.s || !h.inCols) { tip.hidden = true; return; }
    const role = h.r.r.includes(h.s.id) ? 'consumed' : h.r.p.includes(h.s.id) ? 'produced' : 'not involved';
    tip.hidden = false; tip.style.left = (h.x + 14) + 'px'; tip.style.top = (h.y + 10) + 'px';
    tip.innerHTML = `<b>${esc(h.r.label)}</b><br>${esc(h.s.label)}: ${role}${q(h.r) != null ? `<br>log₁₀|rate| ${(Math.abs(q(h.r)) - 30).toFixed(1)}` : ''}${h.r.ea != null ? `<br>Ea ${h.r.ea} kJ/mol` : ''}`;
  });
  cv.addEventListener('mouseleave', () => { $('nx-tip').hidden = true; });
  cv.addEventListener('click', (ev) => { const h = hit(ev); if (!h.inCols && h.s) selectSpecies(h.s.id); else if (h.r) selectReaction(h.r.id); });
  $('nx-foot').innerHTML = `<span>Rows: species by number of reactions. Columns: reactions${n.sim ? ', fastest first at this time' : ' in file order'}. ${S.mono ? 'Dark' : 'Blue'}: consumed${S.mono ? '' : ', orange: produced'}${n.sim ? '; intensity: log |net rate|' : ''}. Hover for the equation; click to select.</span>`;
  return '';
}

// ---------------------------------------------------------------- 4. Neighbourhood
function ego() {
  const n = S.net, c = (S.sel && S.sel.sp) || S.src, sp = n.sp.get(c);
  const prod = (n.prod.get(c) || []).slice(), cons = (n.cons.get(c) || []).slice();
  const rank = (r) => qmag(r) ?? (r.r.length + r.p.length);
  prod.sort((a, b) => rank(b) - rank(a)); cons.sort((a, b) => rank(b) - rank(a));
  const cap = 14, P = prod.slice(0, cap), C = cons.slice(0, cap);
  const W = Math.max(760, ($('nx-canvas').clientWidth || 900) - 4), H = 580, cx = W / 2, cy = H / 2 + 10, R1 = 150, R2 = 245;
  let edges = '', nodes = '';
  const place = (list, side) => list.map((r, i) => {
    const span = Math.PI * 0.8, a0 = side < 0 ? Math.PI - span / 2 : -span / 2;
    const a = list.length === 1 ? (side < 0 ? Math.PI : 0) : a0 + (span * i) / (list.length - 1);
    return { r, a, made: side < 0, x: cx + R1 * Math.cos(a), y: cy + R1 * Math.sin(a) };
  });
  const ring = [...place(P, -1), ...place(C, 1)];
  const partners = new Map();
  for (const it of ring) {
    const others = [...it.r.r, ...it.r.p].filter((s) => s !== c);
    others.forEach((s, k) => { if (!partners.has(s)) partners.set(s, { a: it.a + (k - (others.length - 1) / 2) * 0.09, from: it }); });
    const w = qmag(it.r);
    edges += `<line x1="${cx}" y1="${cy}" x2="${it.x}" y2="${it.y}" stroke="${it.made ? '#de7821' : '#2a5db0'}" stroke-width="${w != null ? (1 + 4 * (w / 40)).toFixed(2) : 1.4}" opacity=".7"/>`;
  }
  for (const [s, p] of partners) {
    const x = cx + R2 * Math.cos(p.a), y = cy + R2 * Math.sin(p.a);
    edges += `<line x1="${p.from.x}" y1="${p.from.y}" x2="${x}" y2="${y}" stroke="#c9ccd2" stroke-width="1"/>`;
    const o = n.sp.get(s); if (!o) continue;
    nodes += `<g class="node" data-sp="${esc(s)}" tabindex="0" role="button" transform="translate(${x},${y})"><circle r="17" fill="#fff" stroke="#9aa0a8"/><text y="4" text-anchor="middle" class="nlabel">${esc(o.label.slice(0, 7))}</text><title>${esc(o.label)}</title></g>`;
  }
  for (const it of ring) nodes += `<g class="rnode" data-rx="${esc(it.r.id)}" tabindex="0" role="button" transform="translate(${it.x},${it.y})"><rect x="-6" y="-6" width="12" height="12" transform="rotate(45)" fill="${it.made ? '#de7821' : '#2a5db0'}"/><title>${esc(it.r.label)}</title></g>`;
  const pic = dep(sp, 120, 90);
  nodes += `<g class="node" data-sp="${esc(c)}" transform="translate(${cx},${cy})"><circle r="70" fill="#fff" stroke="#111" stroke-width="2"/>${pic || `<text y="6" text-anchor="middle" class="nlabel big">${esc(sp.label)}</text>`}<text y="90" text-anchor="middle" class="nlabel big">${esc(sp.label)}</text></g>`;
  const head = `<text x="${cx - R2}" y="30" class="colhead" text-anchor="middle">made by (${prod.length})</text><text x="${cx + R2}" y="30" class="colhead" text-anchor="middle">used by (${cons.length})</text>`;
  $('nx-foot').innerHTML = `<span>Centre: ${esc(sp.label)}. Left: reactions that make it; right: reactions that use it${prod.length > cap || cons.length > cap ? ` (top ${cap} each by ${n.sim ? 'rate' : 'size'})` : ''}. Outer ring: the other species in those reactions — click one to re-centre.</span>`;
  return frame(head + edges + nodes, W, H, 'Neighbourhood of ' + sp.label);
}

// ---------------------------------------------------------------- 5. Energy
const INERT = new Set(['AR', 'Ar', 'ar', 'HE', 'He', 'he', 'N2', 'n2']);
function farthest() {
  const n = S.net;
  if (n.kind === 'mechanism') { const co2 = n.species.find((s) => s.label.toLowerCase() === 'co2'); if (co2) return co2.id; }
  const { d } = depths(S.src); let best = null, k = -1;
  for (const [s, v] of d) { const sp = n.sp.get(s); if (v > k && !SIDE.has(sp.smiles) && !INERT.has(sp.label)) { k = v; best = s; } }
  return best;
}
const msg = (t) => { $('nx-foot').innerHTML = ''; return `<p class="status" style="padding:32px;max-width:560px">${esc(t)}</p>`; };
function energy() {
  const n = S.net;
  const tgt = S.tgt || farthest();
  const path = tgt && tgt !== S.src ? cheapest(S.src, tgt) : null;
  if (!path || !path.length) return msg('Pick a target species (click a species, then “Route to here”) to draw its energy profile.');
  const steps = path.map((st) => {
    const B = barrierOf(st.r);
    const fwd = st.r.r.includes(st.from);
    const dE = st.r.dG != null ? st.r.dG : st.r.dh != null ? (fwd ? st.r.dh : -st.r.dh) : null;
    return { ...st, B, dE };
  });
  if (!steps.some((s) => s.B || s.dE != null)) return msg('This network has no energies. Add a barrier and/or dG column to your CSV (or open a kinetics mechanism) to see a reaction-coordinate profile.');
  let E = 0;
  const pts = [{ label: n.sp.get(S.src).label, E: 0 }];
  steps.forEach((s) => { const ts = s.B ? E + Math.max(0, s.B.v) : null; E += s.dE ?? 0; pts.push({ ts, label: n.sp.get(s.to).label, E, r: s.r }); });
  const all = pts.flatMap((p) => [p.E, p.ts]).filter((v) => v != null);
  const lo = Math.min(...all), hi = Math.max(...all);
  const W = Math.max(640, 170 * pts.length), H = 420, y = (v) => 50 + (hi - v) / (hi - lo || 1) * (H - 110), dx = (W - 80) / (pts.length - 1 || 1);
  let svg = `<line x1="40" y1="${y(0)}" x2="${W - 20}" y2="${y(0)}" stroke="#ddd" stroke-dasharray="4 4"/>`;
  pts.forEach((p, i) => {
    const x = 40 + i * dx;
    svg += `<line x1="${x - 34}" y1="${y(p.E)}" x2="${x + 34}" y2="${y(p.E)}" stroke="#111" stroke-width="3"/><text x="${x}" y="${y(p.E) + 18}" text-anchor="middle" class="nlabel">${esc(p.label.slice(0, 18))}</text><text x="${x}" y="${y(p.E) - 8}" text-anchor="middle" class="elab">${p.E.toFixed(1)}</text>`;
    if (i) {
      const x0 = 40 + (i - 1) * dx + 34, x1 = x - 34, y0 = y(pts[i - 1].E), y1 = y(p.E);
      if (p.ts != null) {
        const xm = (x0 + x1) / 2, ym = y(p.ts);
        svg += `<path data-rx="${esc(p.r.id)}" d="M${x0} ${y0}C${xm - 10} ${y0} ${xm - 30} ${ym} ${xm} ${ym}S${x1} ${y1} ${x1} ${y1}" fill="none" stroke="#2a5db0" stroke-width="2"/><text x="${xm}" y="${ym - 8}" text-anchor="middle" class="elab hot">‡ ${(p.ts - pts[i - 1].E).toFixed(1)}</text>`;
      } else svg += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#9aa0a8" stroke-dasharray="3 3"/>`;
    }
  });
  $('nx-foot').innerHTML = `<span>Levels: ${n.kind === 'mechanism' ? 'cumulative standard reaction enthalpy ΔH°(298 K) from the NASA polynomials, kJ/mol' : 'cumulative dG from your CSV, in its units'}; humps: ${n.kind === 'mechanism' ? 'Arrhenius Ea above the step’s starting level (a fitted parameter, not a computed TS energy)' : 'your barrier column'}. Path: cheapest route ${esc(n.sp.get(S.src).label)} → ${esc(n.sp.get(tgt).label)}.</span>`;
  return frame(svg, W, H, 'Reaction coordinate profile');
}

// ---------------------------------------------------------------- 6. Force
function force() {
  const n = S.net;
  $('nx-foot').innerHTML = '';
  if (n.kind !== 'example') return msg('The force view is the standalone network export, built for the five bundled example networks. For this network use Paper, Flow, Matrix or Neighbourhood.');
  return `<div class="frame" style="margin:0;border:0;width:100%;min-width:100%"><iframe title="${esc(n.name)} — interactive network" src="networks/${n.id}.html" style="width:100%;height:100%;display:block"></iframe></div><p class="status" style="padding:0 12px 8px">Use <b>Full screen</b> above (Esc to leave), or <a href="networks/${n.id}.html" target="_blank" rel="noopener">open the standalone file in a new tab ↗</a></p>`;
}

// The embedded export measures its size when it loads. In a hidden or still-collapsing frame that
// gives a 300 px canvas at 10% zoom (referee report), so tell it to refit once it has a size and on every resize.
function refitForce(canvas) {
  const fr = canvas.querySelector('iframe'); if (!fr) return;
  const kick = () => { try { const w = fr.contentWindow; if (w) { w.dispatchEvent(new Event('resize')); w.dispatchEvent(new w.KeyboardEvent('keydown', { key: '0', code: 'Digit0', ctrlKey: true, bubbles: true })); /* the export's own Ctrl+0 = fit to view */ } } catch { /* other origin: nothing to do */ } };
  fr.loading = 'eager';
  fr.addEventListener('load', () => { requestAnimationFrame(() => requestAnimationFrame(kick)); setTimeout(kick, 400); });
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => kick()); ro.observe(fr); fr.addEventListener('load', () => kick()); }
}

// ---------------------------------------------------------------- selection + detail
function selectSpecies(id) { S.sel = { sp: id }; render(); }
function selectReaction(id) { S.sel = { rx: id }; render(); }
function findSpecies() {
  const v = $('nx-find').value.trim().toLowerCase();
  if (!v) return;
  const s = S.net.species.find((x) => x.label.toLowerCase() === v) || S.net.species.find((x) => x.label.toLowerCase().includes(v) || (x.smiles || '').toLowerCase() === v);
  if (s) selectSpecies(s.id); else note('No species matches “' + $('nx-find').value + '”.');
}
function detail() {
  const n = S.net, el = $('nx-detail');
  if (!S.sel) { el.innerHTML = `<p class="status" style="margin:0">Select a species or reaction for details. Source: <b>${esc(n.sp.get(S.src).label)}</b>${S.tgt ? ` · target: <b>${esc(n.sp.get(S.tgt).label)}</b>` : ''}.</p>`; return; }
  if (S.sel.sp) {
    const s = n.sp.get(S.sel.sp); if (!s) return;
    const pic = dep(s, 180, 130);
    const xf = n.sim ? n.sim.frames[S.frame].x[+s.id] : null;
    el.innerHTML = `<div class="nd">${pic ? `<svg viewBox="-90 -65 180 130" width="180" height="130">${pic}</svg>` : ''}<div><h3>${esc(s.label)}</h3><p class="mono small">${esc(s.smiles || 'no structure for this label')}</p><p class="small">${(n.prod.get(s.id) || []).length} reactions make it, ${(n.cons.get(s.id) || []).length} use it${s.hf != null ? ` · ΔH°f(298 K) ${s.hf} kJ/mol` : ''}${xf != null ? ` · mole fraction now 10^${xf}` : ''}${n.sim && n.sim.frames[S.frame].drgep ? ` · DRGEP importance now ${n.sim.frames[S.frame].drgep[+s.id]} (pyMARS)` : ''}${s.stock ? ' · purchasable' : ''}</p><div class="row"><button type="button" class="chip" data-act="src" data-id="${esc(s.id)}">Start from here</button><button type="button" class="chip" data-act="tgt" data-id="${esc(s.id)}">Route to here</button><button type="button" class="chip" data-act="ego" data-id="${esc(s.id)}">Neighbourhood</button></div></div></div>`;
  } else {
    const r = n.rx.get(S.sel.rx); if (!r) return;
    const names = (ids) => ids.map((x) => (n.sp.get(x) || { label: x }).label).join(' + ');
    const v = q(r);
    const facts = [r.ea != null ? `Ea ${r.ea} kJ/mol` : '', r.dh != null ? `ΔH° ${r.dh} kJ/mol` : '', r.barrier != null ? `barrier ${r.barrier}` : '', r.dG != null ? `dG ${r.dG}` : '', v != null ? `net rate now 10^${(Math.abs(v) - 30).toFixed(1)} kmol/m³/s${v < 0 ? ' (running backwards)' : ''}` : '', r.plausibility != null ? `plausibility ${r.plausibility.toFixed(2)}` : ''].filter(Boolean).join(' · ');
    const pic = r.svg ? r.svg.replace('<svg', '<svg class="rxn-pic"') : rxnPicture(r);
    const enz = S.enzymes && S.enzymes.steps && S.enzymes.steps[r.label];
    el.innerHTML = `<div><h3>${esc(r.label)}</h3>${pic ? `<div class="rxn-wrap">${pic}</div>` : ''}<p class="mono small">${esc(names(r.r))} ${r.rev ? '⇌' : '→'} ${esc(names(r.p))}</p>${facts ? `<p class="small">${facts}</p>` : ''}${r.notes ? `<p class="small">${esc(r.notes)}</p>` : ''}
      <div class="row">${r.mech_id || r.smiles ? `<button type="button" class="chip" data-act="mech" data-id="${esc(r.id)}">Arrows, map and k-shell →</button>` : ''}</div>
      ${enz && !enz.error ? `<div class="enz"><h4>Enzyme</h4><p class="small" style="margin:0"><b>${esc(enz.name)}</b> (${esc(enz.gene)}, human) · EC ${esc(enz.ec.join(', '))} · <a href="${enz.uniprot_url}" target="_blank" rel="noopener">UniProt ${esc(enz.accession)}</a> · ${enz.pdb_count} PDB entries${enz.pdb.length ? ` (e.g. ${enz.pdb.slice(0, 3).map((p) => `<a href="https://www.rcsb.org/structure/${p}" target="_blank" rel="noopener">${p}</a>`).join(', ')})` : ''}</p>${siteControls(enz)}<div class="enz3d" id="nx-enz3d"></div><div id="nx-enz-key"></div><p class="small" style="color:var(--muted);margin:4px 0 0">AlphaFold model ${esc(enz.alphafold.model || '')}: one line per residue (C-alpha trace). Sites are UniProt’s curated catalytic residues and ligand contacts. <a href="${enz.alphafold.url}" target="_blank" rel="noopener">AlphaFold DB ↗</a></p></div>` : ''}</div>`;
    if (enz && !enz.error) drawEnzyme(enz);
  }
}
// ---------- enzyme: AlphaFold trace with the active site lit up ----------
const AA3 = { A: 'Ala', R: 'Arg', N: 'Asn', D: 'Asp', C: 'Cys', E: 'Glu', Q: 'Gln', G: 'Gly', H: 'His', I: 'Ile', L: 'Leu', K: 'Lys', M: 'Met', F: 'Phe', P: 'Pro', S: 'Ser', T: 'Thr', W: 'Trp', Y: 'Tyr', V: 'Val' };
const SITE_COLS = ['#ff9f1c', '#2ca02c', '#9467bd', '#17becf', '#e377c2', '#8c564b', '#bcbd22', '#7f7f7f'];
function siteGroups(enz) {
  const groups = [];
  const act = (enz.sites || []).filter((x) => x.type === 'active');
  if (act.length) groups.push({ key: 'active', name: 'Catalytic residues', col: '#d62728', sites: act });
  const by = new Map();
  for (const x of (enz.sites || []).filter((y) => y.type !== 'active')) {
    const k = x.type === 'site' ? 'Other site' : (x.label || 'ligand');
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(x);
  }
  [...by.entries()].sort((a, b) => b[1].length - a[1].length).forEach(([k, v], i) => groups.push({ key: 'b:' + k, name: k === 'Other site' ? k : 'Binds ' + k, col: SITE_COLS[i % SITE_COLS.length], sites: v }));
  return groups;
}
function siteControls(enz) {
  const gs = siteGroups(enz);
  if (!gs.length) return '<p class="small" style="color:var(--muted)">UniProt lists no catalytic or binding residues for this enzyme.</p>';
  S.enzView = S.enzView || { colour: 'site', zoom: false, off: new Set() };
  return `<div class="row enz-ctl"><span class="seg" role="group" aria-label="Colour the protein by"><button type="button" data-enz="site" aria-pressed="${S.enzView.colour === 'site'}">Active site</button><button type="button" data-enz="plddt" aria-pressed="${S.enzView.colour === 'plddt'}">Model confidence</button></span><label class="small"><input type="checkbox" data-enz="zoom" ${S.enzView.zoom ? 'checked' : ''}> Zoom to the site</label></div>
    <div class="row enz-groups">${gs.map((g) => `<button type="button" class="chip enz-g" data-enzg="${esc(g.key)}" aria-pressed="${!S.enzView.off.has(g.key)}"><span class="sw" style="background:${g.col}"></span>${esc(g.name)} <small>(${new Set(g.sites.map((x) => x.start)).size})</small></button>`).join('')}</div>`;
}
function resName(enz, n) { const a = enz.seq && enz.seq[n - 1]; return (AA3[a] || a || '') + n; }
function drawEnzyme(enz) {
  const host = $('nx-enz3d'); if (!host) return;
  if (S.enzStop) S.enzStop();
  const V = S.enzView || { colour: 'plddt', zoom: false, off: new Set() };
  const conf = (p) => (p >= 90 ? '#1d4fd7' : p >= 70 ? '#65cbf3' : p >= 50 ? '#ffdb13' : '#ff7d45');
  const gs = siteGroups(enz).filter((g) => !V.off.has(g.key));
  const marks = [], seen = new Map();
  for (const g of gs) for (const x of g.sites) for (let n = x.start; n <= x.end; n++) {
    if (seen.has(n)) continue; // a residue in two groups keeps the first (catalytic wins)
    seen.set(n, g); marks.push({ i: n - 1, c: g.col, r: g.key === 'active' ? 2.4 : 1.8, t: g.key === 'active' ? resName(enz, n) : '' }); // label catalytic residues only: the rest are listed below
  }
  const bySite = V.colour === 'site' && marks.length;
  S.enzStop = viewer3d(host, {
    atoms: enz.alphafold.ca.map((c, i) => ({ el: 'CA', x: c[0], y: c[1], z: c[2], c: conf(enz.alphafold.plddt[i]) })),
    bonds: enz.alphafold.ca.slice(1).map((_, i) => [i, i + 1, 1]),
  }, { label: enz.name + ' AlphaFold model', trace: true, marks: bySite ? marks : [], dim: bySite,
       focus: V.zoom && marks.length ? marks.map((m) => m.i) : null,
       hint: bySite ? 'Drag to turn · spheres mark the site residues' + (V.zoom ? '; catalytic ones are labelled' : '; tick “Zoom to the site” to label the catalytic ones') : 'Blue: confident (pLDDT ≥ 90); orange: low confidence. Drag to turn' });
  const key = $('nx-enz-key');
  if (key) key.innerHTML = bySite ? `<ul class="small enz-list">${gs.map((g) => {
    const res = [...new Map(g.sites.map((x) => [x.start, x])).values()].sort((a, b) => a.start - b.start);
    return `<li><span class="sw" style="background:${g.col}"></span><b>${esc(g.name)}:</b> ${res.map((x) => resName(enz, x.start) + (x.end !== x.start ? '–' + x.end : '') + (g.key === 'active' && x.label ? ` (${esc(x.label.charAt(0).toLowerCase() + x.label.slice(1))})` : '')).join(', ')}</li>`;
  }).join('')}</ul>` : '';
}
function note(t) { $('nx-status').textContent = t; }
// a reaction drawn from its species' structures, when there is no reaction depiction
function rxnPicture(r) {
  const n = S.net, part = (ids) => ids.map((x) => n.sp.get(x)).filter(Boolean).map((sp) => {
    const d = dep(sp, 120, 90);
    return d ? `<svg viewBox="-60 -45 120 90" width="120" height="90">${d}</svg>` : `<span class="mono small">${esc(sp.label)}</span>`;
  }).join('<span class="plus">+</span>');
  const left = part(r.r), right = part(r.p);
  return left || right ? `<div class="rxn-row">${left}<span class="arr">${r.rev ? '⇌' : '→'}</span>${right}</div>` : '';
}

// ---------------------------------------------------------------- time
function play() {
  if (!S.net.sim) return;
  S.playing = true; $('nx-play').textContent = 'Pause';
  let last = 0;
  const step = (ts) => {
    if (!S.playing) return;
    if (!last || ts - last > (reduced ? 900 : 180)) { last = ts; S.frame = (S.frame + 1) % S.net.sim.frames.length; $('nx-time').value = S.frame; render(); }
    S.raf = requestAnimationFrame(step);
  };
  S.raf = requestAnimationFrame(step);
}
function stop() { S.playing = false; cancelAnimationFrame(S.raf); if ($('nx-play')) $('nx-play').textContent = 'Play'; }

// ---------------------------------------------------------------- CSV
async function loadCSV(text, name) {
  const st = $('nx-csvstatus');
  st.className = 'status';
  if (!text || !text.trim()) { st.className = 'status err'; st.textContent = 'Paste or drop a CSV first.'; return; }
  const R = await S.getRDKit();
  S.rdkit = R;
  const canon = R ? (smi) => { try { const m = R.get_mol(smi.replace(/:\d+\]/g, ']')); if (!m) return null; const c = m.get_smiles(); m.delete(); return c; } catch { return null; } } : null;
  const out = csvToNetwork(text, name, canon);
  if (out.error) { st.className = 'status err'; st.textContent = out.error; return; }
  const net = { ...out.net, description: `${out.net.reactions.length} reactions from ${name}`, dep: 'examples' };
  S.nets = S.nets.filter((x) => x.id !== 'csv').concat(net);
  st.textContent = `Read ${out.net.reactions.length} reactions, ${out.net.species.length} species.` + (out.rejected.length ? ` Skipped ${out.rejected.length} row(s): ` + out.rejected.slice(0, 3).map((x) => `line ${x.line} (${x.why})`).join('; ') + (out.rejected.length > 3 ? '…' : '') : '') + (R ? '' : ' This build has no RDKit.js, so SMILES are not canonicalised and only structures the site already knows are drawn.');
  await open('csv');
  document.getElementById('networks').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
}
