// Mechanism section: inferred curved arrows, what changed, and a reactant -> product morph.
import { inferInBrowser } from './your-reaction.js';
import { drawSide, drawArrows, arrowGeometry, sourceAtoms, loadOctet, octetReady, COLOURS, bondKey, esc, shellHalos, setDrawStyle, styleWeight, styleZoom } from './mech-render.js';

const $ = (id) => document.getElementById(id);
// Arrow sets checked by hand against the textbook mechanism (referee report, 30 Nov 2026).
// Everything else is shown as "bond changes drawn as arrows".
const PERICYCLIC = new Set(['diels_alder_butadiene_ethylene', 'claisen_allyl_vinyl_ether', 'retro_da_cyclohexene', 'cope_15_hexadiene', 'ene_reaction_propene_formaldehyde']);
const HAND_CHECKED = new Set([...PERICYCLIC, 'sn2_bromoethane_hydroxide', 'oh_h_abstraction_propane', 'ro2_15_h_shift_propylperoxy', 'bscission_npropyl', 'oh_addition_ethylene', 'ch3_recombination_o2']);
const SETS = { curated: 'Curated (20)', radical: 'Radical and pericyclic (8)', rgd1: 'RGD1 sample (36)', hstudy: 'Explicit vs implicit H (22)' };
const TOOL_NAMES = { implicit_h: 'Hydrogens implicit', rxnmapper: 'RXNMapper', rxnmapper_v2: 'RXNMapper v2', localmapper: 'LocalMapper', chython_rxnmap: 'chython', slapmapper: 'SLAPMapper', synkit_aamapper: 'SynKit', aamutils: 'AAMUtils' };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let ROWS = [], set = 'curated', cur = null, source = 'gold', view = 'arrows', electrons = false, showMaps = true, custom = null;
let anim = { t: 0, playing: false, raf: 0 };

export async function initMechanism(rows) {
  ROWS = rows;
  await loadOctet();
  // follow the page's Drawing style picker (Draw section), so every structure on the page matches
  const pickStyle = (name) => { if (setDrawStyle(name) && cur) draw(); };
  if (window.IRXN && window.IRXN.tpl) setDrawStyle(window.IRXN.tpl());
  const syncStyle = (name) => [...$('mx-style').querySelectorAll('[data-t]')].forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === name));
  document.addEventListener('irxn:style', (e) => { syncStyle(e.detail); pickStyle(e.detail); });
  if (window.IRXN && window.IRXN.tpl) syncStyle(window.IRXN.tpl());
  $('mx-style').addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    // one picker for the whole page: press the Draw section's button so both stay in step
    const twin = document.querySelector(`#templates [data-t="${b.dataset.t}"]`);
    if (twin) twin.click(); else document.dispatchEvent(new CustomEvent('irxn:style', { detail: b.dataset.t }));
  });
  $('mx-engine').textContent = octetReady()
    ? 'Drawn with Octet-Draw’s renderer (Apache-2.0, © Sam Ellis).'
    : 'Octet-Draw bundle not present in this build — drawn with the built-in renderer. Build the repo site to use Octet.';
  $('mx-cdxml').hidden = !octetReady();
  $('mx-sets').innerHTML = Object.entries(SETS).map(([k, v]) => `<button type="button" class="chip" data-set="${k}" aria-pressed="${k === set}">${v}</button>`).join('');
  $('mx-sets').addEventListener('click', (e) => { const b = e.target.closest('[data-set]'); if (b) { set = b.dataset.set; renderList(); pick(ROWS.find((r) => r.set === set)); } });
  $('mx-q').addEventListener('input', renderList);
  $('mx-list').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) pick(ROWS.find((r) => r.id === b.dataset.id)); });
  $('mx-view').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) { view = b.dataset.view; draw(); } });
  $('mx-elec').addEventListener('change', (e) => { electrons = e.target.checked; draw(); });
  $('mx-maps').addEventListener('change', (e) => { showMaps = e.target.checked; draw(); });
  $('mx-src').addEventListener('click', (e) => { const b = e.target.closest('[data-src]'); if (b) { source = b.dataset.src; draw(); } });
  $('mx-play').addEventListener('click', () => { anim.playing = !anim.playing; if (anim.playing) loop(); else cancelAnimationFrame(anim.raf); syncPlay(); });
  $('mx-t').addEventListener('input', (e) => { anim.t = +e.target.value / 100; anim.playing = false; syncPlay(); drawMorph(); });
  $('mx-copy').addEventListener('click', () => copy(($('mx-canvas').querySelector('svg') || {}).outerHTML || '', 'SVG'));
  $('mx-cdxml').addEventListener('click', copyCdxml);
  $('mx-go').addEventListener('click', runCustom);
  $('mx-smi').addEventListener('keydown', (e) => { if (e.key === 'Enter') runCustom(); });
  renderList();
  pick(ROWS.find((r) => r.id === 'sn2_bromoethane_hydroxide') || ROWS[0]);
}

function renderList() {
  const q = $('mx-q').value.trim().toLowerCase();
  const rows = ROWS.filter((r) => r.set === set && (!q || (r.name + ' ' + r.domain + ' ' + r.id).toLowerCase().includes(q)));
  [...$('mx-sets').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.set === set));
  $('mx-list').innerHTML = rows.map((r) => `<button type="button" class="mx-item" data-id="${r.id}" aria-pressed="${cur && cur.id === r.id}"><b>${esc(r.name)}</b><small>${esc(r.domain)}${typeof r.flow === 'string' ? ' · cannot infer' : ' · ' + r.flow.arrows.length + ' arrows, ' + r.flow.mode}</small></button>`).join('') || '<p class="status">No match.</p>';
}

export function pick(r) {
  if (!r) return;
  custom = null; cur = r; source = 'gold'; anim.t = 0;
  renderList();
  draw();
}

export function showFlow(flow, label, smiles, mapLabel = 'Your map') {
  // a reaction from outside the list (CSV row, custom input)
  custom = { id: 'custom', name: label, domain: 'your reaction', note: '', gold: smiles, flow, tools: {}, mapLabel };
  cur = custom; source = 'gold'; anim.t = 0;
  renderList();
  draw();
  document.getElementById('mechanism').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
}

function current() {
  if (source !== 'gold' && cur.tools[source]) return { flow: cur.tools[source].flow, smiles: cur.tools[source].smiles };
  return { flow: cur.flow, smiles: cur.gold };
}

function draw() {
  cancelAnimationFrame(anim.raf); anim.playing = false; syncPlay();
  [...$('mx-view').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
  $('mx-animctl').hidden = view !== 'animate';
  $('mx-title').textContent = cur.name;
  $('mx-sub').textContent = [cur.domain, cur.note].filter(Boolean).join(' — ');
  // mapper choice
  const tools = Object.entries(cur.tools || {});
  $('mx-src').innerHTML = `<button type="button" class="chip" data-src="gold" aria-pressed="${source === 'gold'}">${cur.id === 'custom' ? esc(cur.mapLabel || 'Your map') : cur.set === 'hstudy' ? 'Hydrogens explicit (as published)' : 'Curated map'}</button>` +
    tools.map(([t, v]) => `<button type="button" class="chip" data-src="${t}" aria-pressed="${source === t}" title="${esc(v.smiles)}">${TOOL_NAMES[t] || t} <span aria-label="${v.same ? 'matches the curated map' : 'differs from the curated map'}" class="${v.same ? 'ok' : 'bad'}">${v.same ? '✓' : '✗'}</span></button>`).join('');
  $('mx-srcrow').hidden = !tools.length;
  const { flow, smiles } = current();
  $('mx-smiles').textContent = smiles;
  if (typeof flow === 'string') {
    const why = /HydrogenBalance/.test(flow)
      ? 'The two sides do not have the same number of hydrogens, so no electron bookkeeping is possible. This usually means the reaction SMILES is missing an H somewhere (for example HO₂ written as [O][O]). Fix the reaction and try again.'
      : /not fully atom-mapped|Unmapped/.test(flow) ? 'This reaction is not fully atom-mapped, so there is nothing to infer arrows from.' : 'Arrows cannot be inferred for this mapping.';
    $('mx-canvas').innerHTML = `<div style="padding:24px"><p class="status err" style="margin:0">${why}</p><p class="small" style="color:var(--muted)">${esc(flow)}</p></div>`;
    $('mx-panel').innerHTML = '';
    $('mx-changes').innerHTML = ''; $('mx-notes').innerHTML = ''; return;
  }
  if (view === 'animate') drawMorph();
  else $('mx-canvas').innerHTML = view === 'changes' ? sceneChanges(flow) : sceneArrows(flow);
  $('mx-canvas').classList.remove('enter'); void $('mx-canvas').offsetWidth; $('mx-canvas').classList.add('enter');
  $('mx-changes').innerHTML = changeList(flow);
  const notes = [...(flow.notes || [])];
  if (source !== 'gold' && cur.tools[source] && !cur.tools[source].same) notes.unshift(`${TOOL_NAMES[source] || source}’s atom map differs from the curated one, so these arrows describe a different (wrong) reaction. A plausible-looking map can still push electrons the wrong way.`);
  const checked = source === 'gold' && HAND_CHECKED.has(cur.id);
  const kind = flow.mode === 'radical' ? 'Fishhook arrows, one electron each.' : PERICYCLIC.has(cur.id) ? 'Pericyclic step: each arrow moves an electron pair around one cycle.' : 'Each arrow moves an electron pair.';
  notes.push(kind);
  notes.push(checked
    ? 'Hand-checked: these arrows were compared with the textbook mechanism for this step.'
    : 'Bond changes drawn as arrows: they are inferred from the net change in the atom map, not a checked mechanism. A multi-step reaction is drawn as if it happened in one step.');
  $('mx-title').innerHTML = esc(cur.name) + (cur.id === 'custom' ? '' : checked ? '<span class="inferred-tag checked-tag">hand-checked arrows</span>' : '<span class="inferred-tag">inferred arrows</span>');
  $('mx-notes').innerHTML = notes.map((n) => `<li>${esc(n)}</li>`).join('');
  shellPanel();
  formatsPanel();
}

// ---------------------------------------------------------------- k-shell, drawn like the scheme above
let ABBREV = null, shellK = 1, shellMode = 'whole';
function abbrevSide(side) {
  // shell_abbrev JSON -> renderer side: unique keys, map numbers kept for display, R labels
  const keyOf = (a) => (a.map > 0 ? a.map : 100000 + a.i);
  const byI = new Map(side.atoms.map((a) => [a.i, keyOf(a)]));
  return {
    atoms: side.atoms.map((a) => ({ map: keyOf(a), mapNum: a.map, el: a.el === '*' ? 'C' : a.el, label: a.label, x: a.x, y: a.y, charge: a.charge, radical: a.radical, role: a.role })),
    bonds: side.bonds.filter((b) => byI.has(b.a) && byI.has(b.b)).map((b) => ({ a: byI.get(b.a), b: byI.get(b.b), order: b.order })),
  };
}
function centreMaps(f) {
  const c = new Set();
  f.changes.formed.concat(f.changes.broken).forEach(([a, b]) => { c.add(a); c.add(b); });
  f.changes.order.forEach(([a, b]) => { c.add(a); c.add(b); });
  f.changes.charge.forEach(([m]) => c.add(m)); f.changes.radical.forEach(([m]) => c.add(m));
  return c;
}
async function shellPanel() {
  const el = $('mx-panel');
  const { flow: f } = current();
  if (typeof f === 'string') { el.innerHTML = ''; return; }
  if (!ABBREV) { try { ABBREV = await (await fetch('data/abbrev.json')).json(); } catch { ABBREV = {}; } }
  const ab = source === 'gold' ? ABBREV[cur.id] : null;
  if (shellMode === 'r' && !ab) shellMode = 'whole';
  const ks = shellMode === 'r' ? ab.map((_, k) => k) : [0, 1, 2, 3];
  if (!ks.includes(shellK)) shellK = Math.min(shellK, ks[ks.length - 1]);
  let svg;
  if (shellMode === 'r') {
    const p = ab[shellK], R = abbrevSide(p.reactants), Pp = abbrevSide(p.products);
    const halo = (side) => new Map(side.atoms.filter((a) => a.role).map((a) => [a.map, a.role === 'centre' ? COLOURS.centre : COLOURS.shell]));
    svg = pairSvg(R, Pp, { maps: showMaps, halo: halo(R) }, { maps: showMaps, halo: halo(Pp) }, 'Reaction centre with the rest folded into R groups');
  } else {
    const c = centreMaps(f);
    svg = pairSvg(f.reactants, f.products, { maps: showMaps, halo: shellHalos(f.reactants, c, shellK) }, { maps: showMaps, halo: shellHalos(f.products, c, shellK) }, 'Reaction centre and k-shell');
  }
  el.innerHTML = `<div class="row" style="justify-content:space-between;margin-top:14px"><h3 style="margin:0">Reaction centre and its k-shell</h3>
    <div class="row"><div class="seg" role="group" aria-label="Shell radius k">${ks.map((k) => `<button type="button" data-k="${k}" aria-pressed="${k === shellK}">k = ${k}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Rest of the molecule"><button type="button" data-sm="whole" aria-pressed="${shellMode === 'whole'}">Whole molecule</button>${ab ? `<button type="button" data-sm="r" aria-pressed="${shellMode === 'r'}">Rest as R groups</button>` : ''}</div></div></div>
    <div class="mx-shell">${svg}</div>
    <p class="small" style="color:var(--muted)"><span class="sw" style="background:${COLOURS.centre}"></span> reaction centre (atoms whose bonds, charge or unpaired electrons change) · <span class="sw" style="background:${COLOURS.shell}"></span> one bond away${shellMode === 'whole' ? ` · <span class="sw" style="background:${COLOURS.shell2}"></span> two or more bonds away, up to k` : ''}. Blue numbers are atom-map numbers: the same number is the same atom on both sides. ${shellMode === 'r' ? 'Everything beyond the shell is one label per piece: Me, Et, Ph, Ar (an aromatic ring), (CH<sub>2</sub>)<sub>n</sub>, or R<sub>n</sub> (R<sup>ring</sup> closes a ring). The same R is the same atoms on both sides, and a ring the shell touches is drawn whole. The rules are in <code>analysis/shell_abbrev.py</code>.' : ''}</p>`;
  el.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { shellK = +b.dataset.k; shellPanel(); });
  el.querySelectorAll('[data-sm]').forEach((b) => b.onclick = () => { shellMode = b.dataset.sm; shellPanel(); });
}
function pairSvg(rs, ps, oR, oP, label) {
  const R = drawSide(rs, oR), P = drawSide(ps, oP);
  const gap = 80, pad = 18;
  const rW = R.bbox[2] - R.bbox[0], rH = R.bbox[3] - R.bbox[1], pW = P.bbox[2] - P.bbox[0], pH = P.bbox[3] - P.bbox[1];
  const H = Math.max(rH, pH) + 2 * pad, W = rW + gap + pW + 2 * pad;
  const rx = pad - R.bbox[0], ry = H / 2 - (R.bbox[1] + R.bbox[3]) / 2, px = pad + rW + gap - P.bbox[0], py = H / 2 - (P.bbox[1] + P.bbox[3]) / 2;
  const ax0 = pad + rW + 16, ax1 = ax0 + gap - 32, ay = H / 2;
  return frame(`<g transform="translate(${rx.toFixed(1)},${ry.toFixed(1)})">${R.svg}</g><line x1="${ax0}" y1="${ay}" x2="${ax1 - 8}" y2="${ay}" stroke="#111" stroke-width="${(1.6 * styleWeight()).toFixed(2)}"/><path d="M${ax1} ${ay}l-11 -4.5v9z" fill="#111"/><g transform="translate(${px.toFixed(1)},${py.toFixed(1)})">${P.svg}</g>`, W, H, label);
}

function el(side, m) { const a = side.atoms.find((x) => x.map === m); return esc(a ? a.el : '?'); }
function changeList(f0) {
  // values may come from a backend: force every number through Number() before it reaches innerHTML
  const N = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const num = (rows) => (Array.isArray(rows) ? rows : []).map((r) => (Array.isArray(r) ? r.map(N) : []));
  const c = (f0 && f0.changes) || {};
  const f = { reactants: f0.reactants, changes: { formed: num(c.formed), broken: num(c.broken), order: num(c.order), charge: num(c.charge), radical: num(c.radical), lone_pairs: num(c.lone_pairs) } };
  const R = f.reactants, rows = [];
  const ord = (o) => ({ 1: 'single', 1.5: 'aromatic', 2: 'double', 3: 'triple' }[o] || o);
  f.changes.formed.forEach(([a, b, o]) => rows.push(`<li><i style="background:${COLOURS.formed}"></i>${el(R, a)}${a}–${el(R, b)}${b} formed (${ord(o)})</li>`));
  f.changes.broken.forEach(([a, b, o]) => rows.push(`<li><i style="background:${COLOURS.broken}"></i>${el(R, a)}${a}–${el(R, b)}${b} broken (${ord(o)})</li>`));
  f.changes.order.forEach(([a, b, r, p]) => rows.push(`<li><i style="background:${COLOURS.order}"></i>${el(R, a)}${a}–${el(R, b)}${b} ${ord(r)} → ${ord(p)}</li>`));
  f.changes.charge.forEach(([m, r, p]) => rows.push(`<li><i style="background:${COLOURS.atom}"></i>${el(R, m)}${m} charge ${r} → ${p}</li>`));
  f.changes.radical.forEach(([m, d]) => rows.push(`<li><i style="background:${COLOURS.atom}"></i>${el(R, m)}${m} ${d > 0 ? 'gains' : 'loses'} ${Math.abs(d)} unpaired electron${Math.abs(d) > 1 ? 's' : ''}</li>`));
  f.changes.lone_pairs.forEach(([m, r, p]) => rows.push(`<li><i style="background:${COLOURS.atom};opacity:.5"></i>${el(R, m)}${m} lone pairs ${r} → ${p}</li>`));
  return rows.join('');
}

function frame(parts, w, h, label, zoom = (octetReady() ? 2.1 : 1.15) * styleZoom()) {
  // Octet draws at ACS size (14.4 pt bonds), which is small on screen: scale the view, not the drawing
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}" width="${Math.ceil(w * zoom)}" height="${Math.ceil(h * zoom)}" role="img" aria-label="${esc(label)}"><rect width="100%" height="100%" fill="#fff"/>${parts}</svg>`;
}

// reactants (with arrows) -> products, side by side
function scheme(f, optsR, optsP, overlayR) {
  const R = drawSide(f.reactants, optsR), P = drawSide(f.products, optsP);
  const arrows = overlayR ? overlayR(R) : '';
  const gap = 90, pad = 26;
  const rW = R.bbox[2] - R.bbox[0], rH = R.bbox[3] - R.bbox[1], pW = P.bbox[2] - P.bbox[0], pH = P.bbox[3] - P.bbox[1];
  // arrows can bulge outside the atoms' box
  const extra = overlayR ? 0.9 * R.scale : 0;
  const H = Math.max(rH + 2 * extra, pH) + 2 * pad, W = rW + 2 * extra + gap + pW + 2 * pad;
  const rx = pad + extra - R.bbox[0], ry = H / 2 - (R.bbox[1] + R.bbox[3]) / 2;
  const px = pad + 2 * extra + rW + gap - P.bbox[0], py = H / 2 - (P.bbox[1] + P.bbox[3]) / 2;
  const ax0 = pad + 2 * extra + rW + 18, ax1 = ax0 + gap - 36, ay = H / 2;
  const rxn = `<g stroke="#111" stroke-width="${(1.6 * styleWeight()).toFixed(2)}" fill="none"><line x1="${ax0}" y1="${ay}" x2="${ax1 - 8}" y2="${ay}"/></g><path d="M${ax1} ${ay}l-11 -4.5v9z" fill="#111"/>`;
  return frame(`<g transform="translate(${rx.toFixed(1)},${ry.toFixed(1)})">${R.svg}${arrows}</g>${rxn}<g transform="translate(${px.toFixed(1)},${py.toFixed(1)})">${P.svg}</g>`, W, H, 'Reaction scheme');
}

function sceneArrows(f) {
  const lpR = electrons ? null : sourceAtoms(f.arrows);
  return scheme(f, { electrons, lpAtoms: lpR, maps: showMaps }, { electrons, maps: showMaps }, (R) => drawArrows(arrowGeometry(f.arrows, R, f.reactants), R));
}

function sceneChanges(f) {
  const bR = new Map(), bP = new Map(), dash = new Set(), atoms = new Map(), ring = new Set();
  f.changes.broken.forEach(([a, b]) => { bR.set(bondKey(a, b), COLOURS.broken); dash.add(bondKey(a, b)); });
  f.changes.formed.forEach(([a, b]) => bP.set(bondKey(a, b), COLOURS.formed));
  f.changes.order.forEach(([a, b]) => { bR.set(bondKey(a, b), COLOURS.order); bP.set(bondKey(a, b), COLOURS.order); });
  [...f.changes.charge.map((c) => c[0]), ...f.changes.radical.map((c) => c[0]), ...f.changes.lone_pairs.map((c) => c[0])].forEach((m) => { atoms.set(m, COLOURS.atom); ring.add(m); });
  return scheme(f, { bondColour: bR, bondDash: dash, atomColour: atoms, ring, electrons, maps: showMaps }, { bondColour: bP, atomColour: atoms, ring, electrons, maps: showMaps });
}

// ---------------------------------------------------------------- morph
function drawMorph() {
  const { flow: f } = current();
  if (typeof f === 'string') return;
  const t = ease(anim.t), s = 42;
  const A = new Map(f.reactants.atoms.map((a) => [a.map, a])), B = new Map(f.products.atoms.map((a) => [a.map, a]));
  const P = new Map();
  for (const [m, a] of A) { const b = B.get(m) || a; P.set(m, [(a.x + (b.x - a.x) * t) * s, -(a.y + (b.y - a.y) * t) * s]); }
  const bonds = new Map();
  f.reactants.bonds.forEach((b) => bonds.set(bondKey(b.a, b.b), { a: b.a, b: b.b, r: b.order, p: 0 }));
  f.products.bonds.forEach((b) => { const k = bondKey(b.a, b.b); const o = bonds.get(k) || { a: b.a, b: b.b, r: 0 }; o.p = b.order; bonds.set(k, o); });
  let svg = '';
  for (const o of bonds.values()) {
    const p = P.get(o.a), q = P.get(o.b);
    if (!p || !q) continue;
    let op = 1, order = t < 0.5 ? o.r : o.p, col = '#111';
    if (!o.r) { op = t; order = o.p; col = COLOURS.formed; }
    else if (!o.p) { op = 1 - t; order = o.r; col = COLOURS.broken; }
    else if (o.r !== o.p) col = COLOURS.order;
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, ux = -dy / L, uy = dx / L;
    const offs = order === 2 ? [-3.6, 3.6] : order === 3 ? [-5.5, 0, 5.5] : [0];
    for (const off of offs) svg += `<line x1="${(p[0] + ux * off).toFixed(1)}" y1="${(p[1] + uy * off).toFixed(1)}" x2="${(q[0] + ux * off).toFixed(1)}" y2="${(q[1] + uy * off).toFixed(1)}" stroke="${col}" stroke-opacity="${op.toFixed(2)}" stroke-width="${col === '#111' ? 1.6 : 2.6}" stroke-linecap="round"/>`;
  }
  for (const [m, a] of A) {
    if (a.el === 'C' && !(a.charge || a.radical)) continue;
    const [x, y] = P.get(m);
    svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="#fff"/><text x="${x.toFixed(1)}" y="${(y + 6).toFixed(1)}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="17" fill="#111">${a.el}</text>`;
  }
  if (showMaps) for (const [m] of A) { const [x, y] = P.get(m); svg += `<text x="${(x + 10).toFixed(1)}" y="${(y - 9).toFixed(1)}" font-family="Arial,Helvetica,sans-serif" font-size="10" fill="${COLOURS.map}">${m}</text>`; }
  const xs = [...P.values()].map((p) => p[0]), ys = [...P.values()].map((p) => p[1]);
  const x0 = Math.min(...xs) - 40, y0 = Math.min(...ys) - 40, w = Math.max(...xs) - x0 + 40, h = Math.max(...ys) - y0 + 40;
  $('mx-canvas').innerHTML = frame(`<g transform="translate(${(-x0).toFixed(1)},${(-y0).toFixed(1)})">${svg}</g>`, w, h, 'Reactants morphing into products', 1.15);
  $('mx-t').value = Math.round(anim.t * 100);
  $('mx-tlabel').textContent = anim.t < 0.02 ? 'reactants' : anim.t > 0.98 ? 'products' : 'bonds breaking / forming';
}
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
let last = 0;
function loop(ts) {
  if (!anim.playing) return;
  if (ts && last) { anim.t += (ts - last) / 2600; if (anim.t > 1.25) anim.t = -0.25; }
  last = ts || 0;
  const keep = anim.t; anim.t = Math.max(0, Math.min(1, keep)); drawMorph(); anim.t = keep;
  anim.raf = requestAnimationFrame(loop);
}
function syncPlay() { $('mx-play').textContent = anim.playing ? 'Pause' : 'Play'; $('mx-play').setAttribute('aria-pressed', anim.playing); if (!anim.playing) last = 0; }

// ---------------------------------------------------------------- export
async function copy(text, what) {
  try { await navigator.clipboard.writeText(text); flash(`${what} copied.`); } catch { flash(`Could not copy ${what} here — select it from the page instead.`); }
}
function flash(msg) { $('mx-status').textContent = msg; setTimeout(() => { if ($('mx-status').textContent === msg) $('mx-status').textContent = ''; }, 3200); }

async function copyCdxml() {
  const O = await loadOctet();
  const { flow: f } = current();
  if (!O || typeof f === 'string') return;
  // reactants with their curved arrows, tied to atoms / lone pairs / bonds, in Octet's own units
  const side = f.reactants, idx = new Map(side.atoms.map((a, i) => [a.map, i]));
  const R = drawSide(side, { electrons, lpAtoms: sourceAtoms(f.arrows) });
  const geo = arrowGeometry(f.arrows, R, side);
  const mol = JSON.parse(JSON.stringify(R.mol));
  mol.arrows = geo.map((g, i) => {
    const A = f.arrows[i], tie = (e) => (e.bond ? { bond: e.bond.map((m) => idx.get(m)) } : { atom: idx.get(e.atom) });
    return { id: i + 1, kind: g.kind, from: [g.from[0] / R.scale, -g.from[1] / R.scale], to: [g.to[0] / R.scale, -g.to[1] / R.scale], bend: g.sign * O.sweepBend(110), fromOn: tie(A.from), toOn: tie(A.to) };
  });
  copy(O.toCdxml(mol, O.DEFAULT_STYLE), 'CDXML (paste into Octet-Draw or ChemDraw)');
}

// ---------------------------------------------------------------- custom input
// Worked out in the browser (js/your-reaction.js) unless a local backend answers. The backend is used only when it answers: ?api=<url>, or the same origin if it serves /api/health.
let API = null;
export function apiBase() { return API; }
export const apiReady = (async () => {
  const q = new URLSearchParams(location.search).get('api');
  // same origin only when the page is served by the backend itself (uvicorn's default port); else ?api= is needed
  // ?api= is honoured only for a backend on this machine, so a crafted link cannot point the page at another server
  const local = (u) => { try { const h = new URL(u).hostname; return h === 'localhost' || h === '127.0.0.1' || h === '[::1]'; } catch { return false; } };
  const candidates = q ? (local(q) ? [q.replace(/\/$/, '')] : []) : (location.port === '8000' ? [''] : []);
  for (const base of candidates) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
      const r = await fetch(base + '/api/health', { signal: ctl.signal }); clearTimeout(t);
      if (r.ok && (r.headers.get('content-type') || '').includes('json')) { API = base; return true; }
    } catch { /* no backend here */ }
  }
  return false;
})();
async function runCustom() {
  const smi = $('mx-smi').value.trim();
  if (!smi) return;
  await apiReady;
  const base = apiBase();
  $('mx-cstatus').className = 'status';
  $('mx-cstatus').textContent = 'Inferring arrows…';
  if (base === null) { await inferInBrowser(smi, 'Your reaction', (t, err) => { $('mx-cstatus').className = 'status' + (err ? ' err' : ''); $('mx-cstatus').textContent = t; }); return; }
  try {
    const r = await fetch(base + '/api/mapping/electron-flow', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reaction: smi }) });
    if (!r.ok) throw new Error((await r.json()).detail || r.statusText);
    const body = await r.json();
    if (!body.available) { $('mx-cstatus').className = 'status err'; $('mx-cstatus').textContent = body.reason; return; }
    $('mx-cstatus').textContent = `Mapped by ${body.mapping_source}${body.mapping_confidence ? ' (' + body.mapping_confidence + ')' : ''}.`;
    showFlow(body.flow, 'Your reaction', body.mapped_reaction_smiles);
  } catch (e) {
    $('mx-cstatus').className = 'status err';
    $('mx-cstatus').textContent = 'The backend did not answer (' + e.message + '). Is it running?';
  }
}

// ---------- the same reaction in other formats (precomputed by site/build_mechanisms.py) ----------
function formatsPanel() {
  const el = $('mx-formats'); if (!el) return;
  const f = (source === 'gold' && cur && cur.formats) || null;
  if (!f) { el.innerHTML = ''; return; }
  const box = (label, text, note) => `<p class="small" style="margin:10px 0 2px"><b>${label}</b>${note ? ` <span style="color:var(--muted)">${note}</span>` : ''}</p><div class="mono-wrap" style="font-family:var(--mono);font-size:12px;word-break:break-all;background:#f6f6f4;padding:6px 8px;border-radius:6px">${esc(text)}</div>`;
  const tmpl = (t, k) => (t && t.smirks ? box(`SMIRKS template, centre${k ? ' + ' + k + ' bond' : ' only'}`, t.smirks, t.reproduces_products ? '· applying it to the reactants gives the products' : '· applying it does <i>not</i> give the products (radicals and some hydrogen moves cannot be written in RDKit SMARTS)') : '');
  el.innerHTML = `<details style="margin-top:14px"><summary><h3 style="display:inline;margin:0">This reaction in other formats</h3></summary>
    ${typeof f.rinchi === 'string' ? box('RInChI-style', f.rinchi, '· built from standard InChIs in the RInChI v1.00 layout; no atom map') : ''}
    ${tmpl(f.smirks0, 0)}${tmpl(f.smirks1, 1)}
    <div class="row" style="margin-top:10px">${typeof f.rxnfile === 'string' ? '<button type="button" class="chip" id="mx-rxnfile">Download MDL RXN file (with atom maps)</button>' : ''}</div>
    <p class="small" style="color:var(--muted)">ReactSeq strings come from the authors’ own code, which runs in the backend (<code>POST /api/reaction/export</code>) when it is installed.</p></details>`;
  const b = $('mx-rxnfile');
  if (b) b.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([f.rxnfile], { type: 'chemical/x-mdl-rxnfile' })); a.download = `${cur.id}.rxn`; a.click(); };
}
