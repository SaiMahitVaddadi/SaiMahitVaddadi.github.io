// The Degradation page: BRICS / RECAP / rule / retro cuts of each molecule, every cut written as
// a balanced reaction and scored by whichever thermochemistry models cover its species.
import { drawSide, loadOctet, setDrawStyle, octetReady, styleWeight, styleZoom, COLOURS, bondKey } from './mech-render.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MODELS = ['ga', 'tcit', 'rmg'];
const MNAME = { ga: 'Group additivity', tcit: 'TCIT', rmg: 'RMG libraries', alfabet_cycle: 'ALFABET (BDE cycle)' };
const METHOD = { brics: 'BRICS', recap: 'RECAP', rule: 'rule', retro: 'retro step' };
const BRICS_COL = '#d9822b', RECAP_COL = '#2a5db0', BOTH_COL = '#7c3aed';
const S = { d: null, mol: null, sel: null, rows: [], sort: { key: 'method', dir: 1 } };

(async () => {
  await loadOctet(new URL('vendor/octet.js', document.baseURI).href);
  S.d = await (await fetch('data/degradation.json')).json();
  const classes = [...new Set(S.d.molecules.map((m) => m.class))].sort();
  $('dg-class').innerHTML = '<option value="">all</option>' + classes.map((c) => `<option>${esc(c)}</option>`).join('');
  fillMolecules();
  wire();
  wireTree();
  pick(S.d.molecules[0].id);
  stats();
  knownTable();
  treesTable();
  notes();
})();

function fillMolecules() {
  const k = $('dg-class').value;
  const list = S.d.molecules.filter((m) => !k || m.class === k);
  $('dg-mol').innerHTML = list.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');
  if (!list.some((m) => m.id === S.mol)) S.mol = list[0] && list[0].id;
}

// ---------- the molecule, with its cut bonds marked ----------
function frame(parts, w, h, label, max) {
  const room = Math.max(280, max || 560);
  const zoom = Math.min((octetReady() ? 2.1 : 1.15) * styleZoom(), room / w);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}" width="${Math.ceil(w * zoom)}" height="${Math.ceil(h * zoom)}" role="img" aria-label="${esc(label)}"><rect width="100%" height="100%" fill="#fff"/>${parts}</svg>`;
}
function moleculeSvg(m, width) {
  const dep = m.depiction;
  if (!dep) return '<p class="small">No drawing.</p>';
  const byIndex = new Map(dep.bonds.map((b) => [b.i, b]));
  const colour = new Map();
  const set = (list, col) => list.forEach((i) => {
    const b = byIndex.get(i);
    if (!b) return;
    const k = bondKey(b.a, b.b);
    colour.set(k, colour.has(k) && colour.get(k) !== col ? BOTH_COL : col);
  });
  set(m.brics_bonds, BRICS_COL);
  set(m.recap_bonds, RECAP_COL);
  const R = drawSide(dep, { bondColour: colour });
  const w = R.bbox[2] - R.bbox[0], h = R.bbox[3] - R.bbox[1], pad = 16;
  return frame(`<g transform="translate(${(pad - R.bbox[0]).toFixed(1)},${(pad - R.bbox[1]).toFixed(1)})">${R.svg}</g>`,
    w + 2 * pad, h + 2 * pad, m.name, width);
}
function pick(id) {
  S.mol = id;
  $('dg-mol').value = id;
  const m = S.d.molecules.find((x) => x.id === id);
  const w = ($('dg-molcard').clientWidth || 520) - 40;
  $('dg-molcard').innerHTML = `<h3 style="margin:0">${esc(m.name)}</h3>
    <p class="small" style="margin:4px 0 8px;color:var(--muted)">${esc(m.class)} · ${esc(m.why)}</p>
    <div class="pic">${moleculeSvg(m, w)}</div>
    <div class="dg-legend"><span><i style="background:${BRICS_COL}"></i>BRICS bond</span><span><i style="background:${RECAP_COL}"></i>RECAP bond</span><span><i style="background:${BOTH_COL}"></i>both</span></div>
    <p class="small" style="margin:10px 0 2px"><b>BRICS fragments</b> (${m.brics_fragments.length})</p>
    <div class="mono-wrap">${esc(m.brics_fragments.join(' · '))}</div>
    <p class="small" style="margin:6px 0 2px"><b>RECAP leaves</b> (${m.recap.n_leaves})</p>
    <div class="mono-wrap">${esc(m.recap.leaves.join(' · '))}</div>
    <p class="small" style="margin:6px 0 0"><b>SMILES</b></p><div class="mono-wrap">${esc(m.smiles)}</div>`;
  table();
  treePick(id);
}

// ---------- the cut table ----------
function dH(r, model) {
  if (model === 'alfabet_cycle') return r.alfabet_cycle ? r.alfabet_cycle.dH : null;
  const t = r.thermo && r.thermo[model];
  return t ? t.dH : null;
}
function scored(r) {
  return MODELS.some((m) => dH(r, m) !== null) || r.alfabet_cycle || r.alfabet;
}
function rows() {
  const method = $('dg-method').value, mode = $('dg-mode').value;
  const onlyKnown = $('dg-known').checked, onlyScored = $('dg-scored').checked;
  return S.d.reactions.filter((r) => (r.molecule === S.mol || (r.method === 'retro' && (!method || method === 'retro')))
    && (!method || r.method === method) && (!mode || r.mode === mode)
    && (!onlyKnown || r.known) && (!onlyScored || scored(r)));
}
const COLS = [
  ['method', 'From', (r) => METHOD[r.method] || r.method],
  ['bond_label', 'Bond', (r) => esc(r.bond_label || '')],
  ['mode', 'Reading', (r) => r.mode],
  ['products', 'Products', (r) => `<span class="mono" style="font-size:11.5px">${esc(r.right.join(' + '))}</span>`],
  ['ga', 'GA ΔH', (r) => fmt(dH(r, 'ga'))],
  ['alfabet_cycle', 'ALFABET ΔH', (r) => fmt(dH(r, 'alfabet_cycle'))],
  ['bde', 'BDE', (r) => (r.alfabet ? Math.round(r.alfabet.pred) : '<span class="miss">–</span>')],
  ['known', 'Known', (r) => (r.known ? '<span class="known">✓</span>' : '<span class="miss">–</span>')],
];
const fmt = (v) => (v === null || v === undefined ? '<span class="miss">–</span>' : Math.round(v));
function sortVal(r, k) {
  if (k === 'ga' || k === 'alfabet_cycle') return dH(r, k) ?? 1e9;
  if (k === 'bde') return r.alfabet ? r.alfabet.pred : 1e9;
  if (k === 'known') return r.known ? 0 : 1;
  if (k === 'products') return r.right.join('+');
  return r[k] ?? '';
}
function table() {
  const list = rows().sort((a, b) => {
    const x = sortVal(a, S.sort.key), y = sortVal(b, S.sort.key);
    return (x > y ? 1 : x < y ? -1 : 0) * S.sort.dir;
  });
  S.rows = list;
  const head = `<thead><tr>${COLS.map(([k, n]) => `<th data-k="${k}" aria-sort="${k === S.sort.key ? (S.sort.dir > 0 ? 'ascending' : 'descending') : 'none'}" scope="col">${n}</th>`).join('')}</tr></thead>`;
  const body = list.map((r) => `<tr data-id="${esc(r.id)}"${r.id === S.sel ? ' class="sel"' : ''}>${COLS.map(([, , f]) => `<td>${f(r)}</td>`).join('')}</tr>`).join('');
  $('dg-table').innerHTML = head + `<tbody>${body}</tbody>`;
  $('dg-count').textContent = `${list.length} cut${list.length === 1 ? '' : 's'} shown · ΔH in kJ/mol, gas phase, 298 K`;
  if (list.length && !list.some((r) => r.id === S.sel)) show(list[0].id);
}

// ---------- one reaction ----------
function sideSvg(list, opts) {
  const key = list.join('.');
  const dep = S.d.sides[key];
  return dep ? drawSide(dep, opts || {}) : null;
}
function reactionSvg(r, width) {
  const R = sideSvg(r.left), P = sideSvg(r.right);
  if (!R || !P) return '<p class="small">No drawing for this reaction.</p>';
  const gap = 80, pad = 20;
  const rW = R.bbox[2] - R.bbox[0], rH = R.bbox[3] - R.bbox[1], pW = P.bbox[2] - P.bbox[0], pH = P.bbox[3] - P.bbox[1];
  const H = Math.max(rH, pH) + 2 * pad, W = rW + gap + pW + 2 * pad;
  const rx = pad - R.bbox[0], ry = H / 2 - (R.bbox[1] + R.bbox[3]) / 2;
  const px = pad + rW + gap - P.bbox[0], py = H / 2 - (P.bbox[1] + P.bbox[3]) / 2;
  const ax0 = pad + rW + 14, ax1 = ax0 + gap - 28, ay = H / 2;
  return frame(`<g transform="translate(${rx.toFixed(1)},${ry.toFixed(1)})">${R.svg}</g>`
    + `<line x1="${ax0}" y1="${ay}" x2="${ax1 - 8}" y2="${ay}" stroke="#111" stroke-width="${(1.6 * styleWeight()).toFixed(2)}"/><path d="M${ax1} ${ay}l-11 -4.5v9z" fill="#111"/>`
    + `<g transform="translate(${px.toFixed(1)},${py.toFixed(1)})">${P.svg}</g>`, W, H, 'Degradation reaction', width);
}
function bars(r) {
  const vals = [...MODELS, 'alfabet_cycle'].map((m) => [m, dH(r, m)]).filter(([, v]) => v !== null && v !== undefined);
  if (!vals.length) return '<p class="small">No model covers every species in this reaction.</p>';
  const max = Math.max(60, ...vals.map(([, v]) => Math.abs(v)));
  const miss = (m) => {
    const t = r.thermo || {};
    const list = t[m + '_missing'] || [];
    return list.length ? `<span class="small" style="color:var(--muted)">cannot do ${esc(list.join(', '))}</span>` : '';
  };
  const mixed = (m) => {
    const t = (r.thermo || {})[m];
    return t && t.mixed && t.mixed.length ? `<span class="small" style="color:var(--muted)">${esc(t.mixed.join(', '))} filled from the RMG libraries</span>` : '';
  };
  const row = (m) => {
    const v = dH(r, m);
    if (v === null || v === undefined) return `<tr><td>${MNAME[m]}</td><td class="miss">–</td><td>${miss(m)}</td></tr>`;
    const w = Math.round((Math.abs(v) / max) * 180);
    return `<tr><td>${MNAME[m]}</td><td style="white-space:nowrap"><b>${v > 0 ? '+' : ''}${Math.round(v)}</b> <span class="bar ${v > 0 ? 'pos' : 'neg'}" style="width:${w}px"></span></td><td>${mixed(m)}</td></tr>`;
  };
  return `<table class="dg-models"><thead><tr><th>Model</th><th>ΔH (kJ/mol)</th><th></th></tr></thead><tbody>${[...MODELS, 'alfabet_cycle'].map(row).join('')}</tbody></table>`;
}
function show(id) {
  S.sel = id;
  const r = S.d.reactions.find((x) => x.id === id);
  if (!r) return;
  document.querySelectorAll('#dg-table tr.sel').forEach((x) => x.classList.remove('sel'));
  const tr = document.querySelector(`#dg-table tr[data-id="${CSS.escape(id)}"]`);
  if (tr) tr.classList.add('sel');
  const el = $('dg-rxn');
  el.hidden = false;
  const width = (el.clientWidth || 900) - 40;
  const bde = r.alfabet
    ? `<p class="small" style="margin:8px 0 0"><b>ALFABET bond dissociation enthalpy</b>: ${Math.round(r.alfabet.pred)} kJ/mol${r.alfabet.ref !== null && r.alfabet.ref !== undefined ? ` (its M06-2X reference for this bond: ${Math.round(r.alfabet.ref)})` : ''} · bond type ${esc(r.alfabet.type)}</p>` : '';
  el.innerHTML = `<div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px">
      <div><h3 style="margin:0">${esc(METHOD[r.method] || r.method)} · ${esc(r.bond_label || '')} · ${esc(r.mode)}</h3>
      <p class="small" style="margin:2px 0 0;color:var(--muted)">${esc(r.note || '')}${r.known ? ' <span class="known">This is the documented route.</span>' : ''}</p></div>
      <button type="button" class="chip" id="dg-copy">Copy reaction SMILES</button></div>
    <div class="canvas">${reactionSvg(r, width)}</div>
    <div class="mono-wrap">${esc(r.left.join('.') + '>>' + r.right.join('.'))}</div>
    ${bars(r)}${bde}`;
  const b = $('dg-copy');
  if (b) b.onclick = () => navigator.clipboard && navigator.clipboard.writeText(r.left.join('.') + '>>' + r.right.join('.'));
}

// ---------- summary ----------
function stats() {
  const s = S.d.summary;
  const cov = (m) => {
    const c = s.coverage[m];
    return `<tr><td>${MNAME[m]}</td><td>${c.covered}</td><td>${Math.round((100 * c.covered) / c.total)}%</td></tr>`;
  };
  const p = s.pairs, cyc = s.alfabet_cycle, alf = s.alfabet;
  $('dg-stats').innerHTML = `
    <div><h4 style="margin:0 0 6px">Coverage of the ${s.coverage.ga.total} balanced reactions</h4>
      <table><thead><tr><th>Model</th><th>Scored</th><th></th></tr></thead><tbody>${MODELS.map(cov).join('')}
      <tr><td>${MNAME.alfabet_cycle}</td><td>${cyc.n}</td><td>${Math.round((100 * cyc.n) / s.coverage.ga.total)}%</td></tr></tbody></table>
      <p class="small" style="color:var(--muted);margin-top:6px">${alf.available ? `ALFABET also gives a bond dissociation enthalpy for all ${alf.bonds} bonds it was asked about.` : `ALFABET did not run here (${esc(alf.why || '')}), so its columns are empty.`}</p></div>
    <div><h4 style="margin:0 0 6px">Where two models both have a number</h4>
      <table><thead><tr><th>Pair</th><th>n</th><th>median |Δ|</th><th>90th pct</th></tr></thead><tbody>
      ${Object.entries(p).map(([k, v]) => `<tr><td>${k.split('|').map((m) => MNAME[m]).join(' vs ')}</td><td>${v.n}</td><td>${v.median_abs ?? '–'}</td><td>${v.p90_abs ?? '–'}</td></tr>`).join('')}
      <tr><td>${MNAME.alfabet_cycle} vs ${MNAME.ga}</td><td>${cyc.vs_ga.n}</td><td>${cyc.vs_ga.median_abs}</td><td>${cyc.vs_ga.p90_abs}</td></tr>
      </tbody></table>
      <p class="small" style="color:var(--muted);margin-top:6px">kJ/mol. The bond-dissociation cycle and group additivity are independent routes to the same ΔH, so the gap between them is a fair reading of how far apart two reasonable estimates sit.</p></div>
    ${alf.available ? `<div><h4 style="margin:0 0 6px">ALFABET against its own reference</h4>
      <table><tbody><tr><td>bonds with a published M06-2X value</td><td>${s.alfabet_vs_dft.n}</td></tr>
      <tr><td>median |predicted − reference|</td><td>${s.alfabet_vs_dft.median_abs} kJ/mol</td></tr>
      <tr><td>90th percentile</td><td>${s.alfabet_vs_dft.p90_abs} kJ/mol</td></tr></tbody></table>
      <p class="small" style="color:var(--muted);margin-top:6px">Most of these bonds are in the set the model was fitted on, so this is a floor on its error, not a test of it.</p></div>` : ''}`;
}
function knownTable() {
  const k = S.d.summary.known_routes;
  const rowsHtml = Object.entries(k.by_molecule).map(([mid, methods]) => {
    const m = S.d.molecules.find((x) => x.id === mid);
    return `<tr><td><a href="#" data-go="${esc(mid)}">${esc(m ? m.name : mid)}</a></td>${['brics', 'recap', 'rule'].map((x) => `<td>${methods.includes(x) ? '<span class="known">✓</span>' : '<span class="miss">–</span>'}</td>`).join('')}</tr>`;
  }).join('');
  $('dg-known-table').innerHTML = `<p class="small" style="margin:6px 0">${k.found} of ${k.n} documented routes turn up among the proposed cuts — rules ${k.by_method.rule}, RECAP ${k.by_method.recap}, BRICS ${k.by_method.brics}.</p>
    <table class="dg-models" style="max-width:520px"><thead><tr><th>Molecule</th><th>BRICS</th><th>RECAP</th><th>rule</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
  $('dg-known-table').querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    $('dg-class').value = '';
    fillMolecules();
    pick(a.dataset.go);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
}
function notes() {
  $('dg-notes').innerHTML = [
    'BRICS (Degen, Wegscheid-Gerlach, Zaliani, Rarey, <i>ChemMedChem</i> 2008) and RECAP (Lewell, Judd, Watson, Hann, <i>J. Chem. Inf. Comput. Sci.</i> 1998) were written to find bonds a chemist could <i>make</i>. Used in reverse they propose bonds that could break; whether the molecule actually breaks there is a separate question, which the “known route” table above is one answer to.',
    'The degradation rules are reaction SMARTS written in <code>site/build_degradation.py</code>: hydrolysis of esters, amides, carbamates, ureas, phosphate esters, nitriles and glycosides, decarboxylation, aryl methyl ether cleavage, oxidative N-demethylation and sulfide oxidation. They are deliberately few and literal.',
    'Retrosynthesis steps are the single steps of the AiZynthFinder and ASKCOS routes already on the Networks page, read backwards. Most of them do not balance without a reagent the search never recorded, so most carry no ΔH.',
    'Every cut is shown twice: as homolysis (the two radicals, which is the bond dissociation enthalpy) and as the closed-shell reading — water across an acyl bond, hydrogen across anything else. They answer different questions and are never mixed.',
    'Group additivity is pgradd (Vlachos group, MIT) with the BensonGA library; TCIT and the RMG thermo libraries are lookups; ALFABET (St. John et al., <i>Nat. Commun.</i> 2020, NREL) is a graph neural network for bond dissociation enthalpies, C/H/N/O only. Its ΔH for a closed-shell reaction comes from a cycle over bond dissociation enthalpies, with 435.8 kJ/mol for H–H and 497.1 for HO–H.',
    'Where a model covers every species but one small molecule, that one value is taken from the RMG libraries and the reaction says so. Nothing is blended silently.',
    'The trees run every method to the end: BRICS and RECAP cut every eligible bond of every fragment until none is left, the rules are applied to every product until none applies (six levels at most), and the stored retrosynthesis routes are kept whole. Identical fragments are one node. Each tree stops at 300 fragments; a capped tree is marked.',
    'The easiest complete breakdown is found by dynamic programming over the tree: each fragment must be broken by one of its cuts, and every piece of that cut must then be broken in turn. Water, hydrogen, oxygen, CO<sub>2</sub>, ammonia, HCl, methane, methanol, formaldehyde and formic acid are never broken further. A fragment none of whose cuts a model can score is left whole for that model, and the summary counts those.',
    'The order check compares complete breakdowns that end in the same fragments. Group additivity and the lookup tables are state functions, so by Hess’s law their totals cannot depend on the order of the cuts; their spread is 0 up to rounding. A bond-dissociation cycle has no such guarantee, and its spread is a direct measure of how self-consistent it is.',
    'All values are gas-phase 298 K enthalpies in kJ/mol. Solvent, which is what actually decides whether a drug hydrolyses on a shelf, is not in any of this.',
  ].map((x) => `<li>${x}</li>`).join('');
}

// ---------- wiring ----------
function wire() {
  $('dg-mol').addEventListener('change', (e) => pick(e.target.value));
  $('dg-class').addEventListener('change', () => { fillMolecules(); pick($('dg-mol').value); });
  ['dg-method', 'dg-mode'].forEach((id) => $(id).addEventListener('change', table));
  ['dg-known', 'dg-scored'].forEach((id) => $(id).addEventListener('change', table));
  $('dg-style').addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    setDrawStyle(b.dataset.t);
    try { localStorage.setItem('irxn-style', b.dataset.t); } catch { /* private mode */ }
    [...$('dg-style').children].forEach((x) => x.setAttribute('aria-pressed', x === b));
    pick(S.mol);
    if (S.sel) show(S.sel);
  });
  $('dg-table').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-k]');
    if (th) { const k = th.dataset.k; S.sort = { key: k, dir: S.sort.key === k ? -S.sort.dir : 1 }; table(); return; }
    const tr = e.target.closest('tr[data-id]');
    if (tr) show(tr.dataset.id);
  });
  $('dg-csv').addEventListener('click', () => {
    const cols = ['id', 'molecule', 'method', 'bond_label', 'mode', 'reactants', 'products', 'ga_dH', 'tcit_dH', 'rmg_dH', 'alfabet_cycle_dH', 'alfabet_bde', 'known'];
    const q = (v) => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
    const lines = [cols.join(','), ...S.rows.map((r) => [r.id, r.molecule, r.method, r.bond_label, r.mode,
      r.left.join('.'), r.right.join('.'), dH(r, 'ga'), dH(r, 'tcit'), dH(r, 'rmg'), dH(r, 'alfabet_cycle'),
      r.alfabet ? r.alfabet.pred : null, r.known ? 1 : 0].map(q).join(','))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = 'interactiverxn_degradation.csv';
    a.click();
  });
  let saved = null;
  try { saved = localStorage.getItem('irxn-style'); } catch { /* */ }
  if (saved && setDrawStyle(saved)) [...$('dg-style').children].forEach((x) => x.setAttribute('aria-pressed', x.dataset.t === saved));
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { pick(S.mol); if (S.sel) show(S.sel); }, 200); });
}

// ======================================================================================
// Full iterative trees: every method run to terminal fragments (data/degr/<id>.json).
// A node is a fragment; a cut is a hyper-edge parent -> children, drawn through a junction
// that carries the cut label and its ΔH. Identical fragments are one node, so it is a DAG.
// ======================================================================================
const T = { cache: new Map(), mol: null, d: null, method: 'brics', model: 'cons', exp: new Set(), path: true, timer: [] };
const TMODEL = { cons: 'Consensus (median)', ga: 'Group additivity', alf: 'ALFABET (BDE cycle)', tcit: 'TCIT', rmg: 'RMG libraries' };
const TMETHOD = { brics: 'BRICS', recap: 'RECAP', rule: 'Degradation rules', retro: 'Retrosynthesis routes' };
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

async function treeData(id) {
  if (!T.cache.has(id)) T.cache.set(id, fetch(`data/degr/${id}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return T.cache.get(id);
}
function composeSide(list) {
  const out = { atoms: [], bonds: [] };
  let dx = 0, off = 0;
  for (const s of list) {
    const d = T.d && T.d.deps[s];
    if (!d) return null;
    const xs = d.atoms.map((a) => a.x), shift = dx - Math.min(...xs);
    d.atoms.forEach((a) => out.atoms.push({ ...a, map: a.map + off, x: +(a.x + shift).toFixed(3) }));
    d.bonds.forEach((b) => out.bonds.push({ a: b.a + off, b: b.b + off, order: b.order }));
    dx = Math.max(...out.atoms.map((a) => a.x)) + 2.2;
    off += d.atoms.length;
  }
  return out;
}
function thumb(smi, box, bondHi) {
  const dep = T.d.deps[smi];
  if (!dep) return `<text x="${box / 2}" y="${box * 0.36}" text-anchor="middle" font-size="10">${esc(smi.slice(0, 18))}</text>`;
  const opts = {};
  if (bondHi) {
    const col = new Map();
    col.set(bondKey(bondHi[0], bondHi[1]), '#d9822b');
    opts.bondColour = col;
  }
  const R = drawSide(dep, opts);
  const w = R.bbox[2] - R.bbox[0] || 1, h = R.bbox[3] - R.bbox[1] || 1;
  const sc = Math.min((box - 8) / w, (box * 0.72 - 8) / h, 1.4);
  const tx = box / 2 - (R.bbox[0] + w / 2) * sc, ty = box * 0.36 - (R.bbox[1] + h / 2) * sc;
  return `<g transform="translate(${tx.toFixed(1)},${ty.toFixed(1)}) scale(${sc.toFixed(3)})">${R.svg}</g>`;
}
function tree() { return T.d && T.d.trees[T.method]; }
function easiestSet() {
  const t = tree(), e = t && t.easiest[T.model];
  return new Set(e ? e.edges : []);
}
function defaultExpand() {
  T.exp = new Set([0]);
  const t = tree();
  if (!t) return;
  const best = easiestSet();
  t.edges.forEach((e, i) => { if (best.has(i)) T.exp.add(e.f); });
}
// which edges are drawn: from expanded nodes; only the easiest breakdown when T.path is on
function visible() {
  const t = tree(), best = easiestSet(), showN = new Set([0]), showE = [];
  const queue = [0], seen = new Set([0]);
  while (queue.length) {
    const n = queue.shift();
    if (!T.exp.has(n)) continue;
    t.edges.forEach((e, i) => {
      if (e.f !== n) return;
      if (T.path && best.size && !best.has(i)) return;
      showE.push(i);
      e.t.forEach((c) => { showN.add(c); if (!seen.has(c)) { seen.add(c); queue.push(c); } });
    });
  }
  return { nodes: [...showN], edges: showE };
}
function layout(vis) {
  const t = tree(), row = new Map([[0, 0]]);
  // rows by breadth-first distance in the drawn graph
  const q = [0];
  while (q.length) {
    const n = q.shift();
    vis.edges.filter((i) => t.edges[i].f === n).forEach((i) => t.edges[i].t.forEach((c) => {
      if (!row.has(c)) { row.set(c, row.get(n) + 1); q.push(c); }
    }));
  }
  const rows = [];
  vis.nodes.forEach((n) => { const r = row.get(n) ?? 0; (rows[r] = rows[r] || []).push(n); });
  const box = vis.nodes.length > 40 ? 84 : 118, gapX = 34, gapY = 120;
  const pos = new Map();
  rows.forEach((list, r) => {
    if (r > 0) {
      const bary = (n) => {
        const ps = vis.edges.filter((i) => t.edges[i].t.includes(n)).map((i) => pos.get(t.edges[i].f)).filter(Boolean);
        return ps.length ? ps.reduce((s, p) => s + p.x, 0) / ps.length : 0;
      };
      list.sort((a, b) => bary(a) - bary(b));
    }
    list.forEach((n, k) => pos.set(n, { x: k * (box + gapX), y: r * (box + gapY), r }));
  });
  const width = Math.max(...rows.map((l) => l.length)) * (box + gapX);
  rows.forEach((list) => {
    const w = list.length * (box + gapX), off = (width - w) / 2;
    list.forEach((n) => { pos.get(n).x += off; });
  });
  return { pos, box, width, height: rows.length * (box + gapY), rows: rows.length };
}
const fmtH = (v) => (v === null || v === undefined ? '–' : `${v > 0 ? '+' : ''}${Math.round(v)}`);
const hCol = (v) => (v === null || v === undefined ? '#9a9a96' : v > 20 ? '#c2372b' : v < -20 ? '#1f8a4c' : '#b7791f');
function drawTree() {
  clearTimeout(T.play);
  T.timer.forEach(clearTimeout); T.timer = [];
  const el = $('dg-graph'), t = tree();
  if (!t) { el.innerHTML = `<p class="small" style="padding:16px">${T.method === 'retro' ? 'No stored retrosynthesis route for this molecule (routes exist for aspirin, ibuprofen and paracetamol).' : 'No tree for this molecule.'}</p>`; treeSummary(); return; }
  const vis = visible(), L = layout(vis), best = easiestSet(), pad = 24;
  const W = Math.max(L.width, 320) + 2 * pad, H = L.height + pad;
  let edgesSvg = '', jSvg = '', nodesSvg = '';
  const perParent = new Map();
  vis.edges.forEach((i) => {
    const e = t.edges[i], p = L.pos.get(e.f);
    if (!p) return;
    const v = e.dH ? e.dH[T.model] : null, onPath = best.has(i);
    const kids = e.t.map((c) => L.pos.get(c)).filter(Boolean);
    const jx = (p.x + L.box / 2 + kids.reduce((s, k) => s + k.x + L.box / 2, 0)) / (kids.length + 1);
    const k = perParent.get(e.f) || 0;
    perParent.set(e.f, k + 1);
    const jy = p.y + L.box + 28 + (k % 3) * 28;
    const stroke = onPath ? hCol(v) : '#c9c9c4', sw = onPath ? 2.6 : 1.2;
    const lvl = p.r + 0.5;
    edgesSvg += `<g class="tl" data-l="${lvl}"><path d="M${pad + p.x + L.box / 2} ${pad + p.y + L.box}L${pad + jx} ${pad + jy}" stroke="${stroke}" stroke-width="${sw}" fill="none"/>`
      + kids.map((k) => `<path d="M${pad + jx} ${pad + jy}C${pad + jx} ${pad + jy + 30},${pad + k.x + L.box / 2} ${pad + k.y - 34},${pad + k.x + L.box / 2} ${pad + k.y}" stroke="${stroke}" stroke-width="${sw}" fill="none"/>`).join('') + '</g>';
    const label = `${e.cut}${e.mode && !['rule', 'retro'].includes(T.method) ? ' · ' + e.mode.replace('genolysis', '.').replace('hydrolysis', 'H₂O') : ''}`;
    jSvg += `<g class="tl tj" data-l="${lvl}" data-e="${i}" tabindex="0" role="button" aria-label="Cut ${esc(label)}, ΔH ${fmtH(v)} kJ/mol"><rect x="${pad + jx - 44}" y="${pad + jy - 11}" width="88" height="22" rx="11" fill="#fff" stroke="${stroke}" stroke-width="${onPath ? 1.8 : 1}"/>`
      + `<text x="${pad + jx}" y="${pad + jy + 4}" text-anchor="middle" font-size="10.5" font-family="Arial,Helvetica,sans-serif" fill="${onPath ? '#111' : '#555'}">${esc(label.length > 15 ? label.slice(0, 14) + '…' : label)} <tspan font-weight="700" fill="${hCol(v)}">${fmtH(v)}</tspan></text>${e.known ? `<circle cx="${pad + jx + 44}" cy="${pad + jy - 10}" r="5" fill="#1f8a4c"><title>documented degradation route</title></circle>` : ''}</g>`;
  });
  vis.nodes.forEach((n) => {
    const p = L.pos.get(n), node = t.nodes[n];
    if (!p) return;
    const expandable = t.edges.some((e) => e.f === n), open = T.exp.has(n);
    const term = !expandable;
    nodesSvg += `<g class="tl tn" data-l="${p.r}" data-n="${n}" transform="translate(${pad + p.x},${pad + p.y})" tabindex="0" role="button" aria-expanded="${open}" aria-label="${esc(node.s)}${term ? ', terminal fragment' : open ? ', expanded' : ', collapsed'}">`
      + `<rect width="${L.box}" height="${L.box}" rx="10" fill="${term ? '#f3f7f1' : '#fff'}" stroke="${n === 0 ? '#111' : term ? '#9fc39a' : '#d6d6d2'}" stroke-width="${n === 0 ? 1.8 : 1.1}"/>`
      + thumb(node.s, L.box)
      + `<text x="${L.box / 2}" y="${L.box - 8}" text-anchor="middle" font-size="9.5" font-family="ui-monospace,Menlo,monospace" fill="#555">${esc(node.s.length > 20 ? node.s.slice(0, 19) + '…' : node.s)}</text>`
      + (expandable ? `<g transform="translate(${L.box - 18},4)"><rect width="14" height="14" rx="3" fill="${open ? '#111' : '#fff'}" stroke="#111"/><path d="M3 7h8${open ? '' : 'M7 3v8'}" stroke="${open ? '#fff' : '#111'}" stroke-width="1.6"/></g>` : '')
      + (node.cap ? `<text x="6" y="14" font-size="10" fill="#c2372b">capped</text>` : '')
      + '</g>';
  });
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(TMETHOD[T.method])} breakdown tree">${edgesSvg}${jSvg}${nodesSvg}</svg>`;
  el.querySelectorAll('.tn').forEach((g) => {
    const act = () => { const n = +g.dataset.n; if (!t.edges.some((e) => e.f === n)) return; if (T.exp.has(n)) collapse(n); else T.exp.add(n); drawTree(); };
    g.addEventListener('click', act);
    g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act(); } });
  });
  el.querySelectorAll('.tj').forEach((g) => {
    const act = () => showEdge(+g.dataset.e);
    g.addEventListener('click', act);
    g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act(); } });
  });
  treeSummary();
}
function collapse(n) {
  // close n and everything only reachable through it
  T.exp.delete(n);
  const t = tree();
  const reach = new Set([0]), q = [0];
  while (q.length) {
    const x = q.shift();
    if (!T.exp.has(x)) continue;
    t.edges.forEach((e) => { if (e.f === x) e.t.forEach((c) => { if (!reach.has(c)) { reach.add(c); q.push(c); } }); });
  }
  [...T.exp].forEach((x) => { if (!reach.has(x)) T.exp.delete(x); });
}
function play() {
  if (reducedMotion()) { drawTree(); return; }
  const gs = [...$('dg-graph').querySelectorAll('.tl')];
  gs.forEach((g) => { g.style.opacity = 0; g.style.transform = 'translateY(-6px)'; g.style.transition = 'none'; });
  const levels = [...new Set(gs.map((g) => +g.dataset.l))].sort((a, b) => a - b);
  levels.forEach((l, k) => {
    T.timer.push(setTimeout(() => {
      gs.filter((g) => +g.dataset.l === l).forEach((g) => {
        g.style.transition = 'opacity .45s ease, transform .45s ease';
        g.style.opacity = 1; g.style.transform = g.dataset.n ? g.getAttribute('transform') ? '' : '' : '';
        g.style.transform = '';
      });
    }, 120 + k * 520));
  });
}
function showEdge(i) {
  const t = tree(), e = t.edges[i];
  const el = $('dg-rxn');
  el.hidden = false;
  const width = (el.clientWidth || 900) - 40;
  const R = composeSide(e.left), P = composeSide(e.right);
  let pic = '<p class="small">No drawing for this step.</p>';
  if (R && P) {
    const Rs = drawSide(R, {}), Ps = drawSide(P, {});
    const gap = 80, pad = 20;
    const rW = Rs.bbox[2] - Rs.bbox[0], rH = Rs.bbox[3] - Rs.bbox[1], pW = Ps.bbox[2] - Ps.bbox[0], pH = Ps.bbox[3] - Ps.bbox[1];
    const Hh = Math.max(rH, pH) + 2 * pad, Ww = rW + gap + pW + 2 * pad;
    const rx = pad - Rs.bbox[0], ry = Hh / 2 - (Rs.bbox[1] + Rs.bbox[3]) / 2;
    const px = pad + rW + gap - Ps.bbox[0], py = Hh / 2 - (Ps.bbox[1] + Ps.bbox[3]) / 2;
    const ax0 = pad + rW + 14, ax1 = ax0 + gap - 28, ay = Hh / 2;
    pic = frame(`<g transform="translate(${rx.toFixed(1)},${ry.toFixed(1)})">${Rs.svg}</g><line x1="${ax0}" y1="${ay}" x2="${ax1 - 8}" y2="${ay}" stroke="#111" stroke-width="${(1.6 * styleWeight()).toFixed(2)}"/><path d="M${ax1} ${ay}l-11 -4.5v9z" fill="#111"/><g transform="translate(${px.toFixed(1)},${py.toFixed(1)})">${Ps.svg}</g>`, Ww, Hh, 'Breakdown step', width);
  }
  const keys = ['ga', 'alf', 'tcit', 'rmg', 'cons'];
  const vals = keys.map((k) => [k, e.dH ? e.dH[k] : null]);
  const max = Math.max(60, ...vals.filter(([, v]) => v !== null && v !== undefined).map(([, v]) => Math.abs(v)));
  const rowsHtml = vals.map(([k, v]) => (v === null || v === undefined
    ? `<tr><td>${TMODEL[k]}</td><td class="miss">–</td></tr>`
    : `<tr><td>${TMODEL[k]}</td><td style="white-space:nowrap"><b>${fmtH(v)}</b> <span class="bar ${v > 0 ? 'pos' : 'neg'}" style="width:${Math.round((Math.abs(v) / max) * 180)}px"></span></td></tr>`)).join('');
  const onPath = easiestSet().has(i);
  el.innerHTML = `<div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px">
      <div><h3 style="margin:0">${esc(TMETHOD[T.method])} · ${esc(e.cut)}${e.env ? ' · ' + esc(e.env) : ''} · ${esc(e.mode)}</h3>
      <p class="small" style="margin:2px 0 0;color:var(--muted)">Step from <span class="mono">${esc(t.nodes[e.f].s)}</span>${onPath ? ` · on the easiest breakdown under ${esc(TMODEL[T.model])}` : ''}${e.known ? ' · <span class="known">the documented route</span>' : ''}${e.bal === false ? ' · does not balance, so no ΔH' : ''}</p></div>
      <button type="button" class="chip" id="dg-copy">Copy reaction SMILES</button></div>
    <div class="canvas">${pic}</div>
    <div class="mono-wrap">${esc(e.left.join('.') + '>>' + e.right.join('.'))}</div>
    <table class="dg-models"><thead><tr><th>Model</th><th>ΔH (kJ/mol)</th></tr></thead><tbody>${rowsHtml}</tbody></table>
    ${e.bde ? `<p class="small" style="margin:8px 0 0"><b>ALFABET bond dissociation enthalpy</b> of the cut bond: ${Math.round(e.bde)} kJ/mol (homolysis, the radical reading of the same cut).</p>` : ''}
    ${e.mixed ? `<p class="small" style="color:var(--muted)">${esc(e.mixed.join(', '))} filled from the RMG libraries.</p>` : ''}`;
  const b = $('dg-copy');
  if (b) b.onclick = () => navigator.clipboard && navigator.clipboard.writeText(e.left.join('.') + '>>' + e.right.join('.'));
  el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
}
function treeSummary() {
  const t = tree(), el = $('dg-tsum');
  if (!t) { el.innerHTML = ''; return; }
  const s = t.stats, ez = s.easiest[T.model], h = s.hess || {};
  const chips = (list) => list.map((x) => `<span class="mono dg-frag">${esc(x)}</span>`).join(' ');
  const hs = (m) => (h[m] ? `${TMODEL[m]} ${h[m].median} (max ${h[m].max}) over ${h[m].groups} set${h[m].groups === 1 ? '' : 's'}` : null);
  const hessLine = ['ga', 'alf', 'tcit', 'rmg', 'cons'].map(hs).filter(Boolean).join(' · ');
  el.innerHTML = `<div class="dg-tstats">
      <div><b>${s.nodes}</b><span>fragments</span></div><div><b>${s.edges}</b><span>cuts</span></div><div><b>${s.depth}</b><span>levels</span></div><div><b>${s.leaves}</b><span>terminal</span></div>
      ${s.truncated ? '<div><b>capped</b><span>at 300 nodes</span></div>' : ''}
      ${s.known_one_step === null || s.known_one_step === undefined ? '' : `<div><b>${s.known_one_step ? '✓' : s.known_reached ? '◐' : '–'}</b><span>${s.known_one_step ? 'documented route, one cut' : s.known_reached ? 'documented products reached' : 'documented route missed'}</span></div>`}
    </div>
    ${ez ? `<p class="small" style="margin:8px 0 4px"><b>Easiest complete breakdown under ${esc(TMODEL[T.model])}</b>: ${ez.n_cuts} cut${ez.n_cuts === 1 ? '' : 's'}, total ΔH <b style="color:${hCol(ez.total)}">${fmtH(ez.total)} kJ/mol</b>${ez.max !== null && ez.max !== undefined ? ` (the dearest complete breakdown: ${fmtH(ez.max)})` : ''}${ez.stops ? ` · ${ez.stops} fragment${ez.stops === 1 ? '' : 's'} left whole because the model cannot score any of their cuts` : ''}. Ends in ${chips(ez.terminal)}</p>`
      : `<p class="small" style="margin:8px 0 4px">${T.model === 'cons' ? 'No model' : esc(TMODEL[T.model])} can score a cut of this molecule${T.method === 'rule' ? ' under these rules' : ''}${T.model === 'cons' ? ' (group additivity has no groups for some of its atoms, and the lookup tables do not contain it)' : ''}, so there is no breakdown to rank${T.model === 'cons' ? '' : ' under it; try the consensus'}. The tree itself is still complete.</p>`}
    ${hessLine ? `<p class="small" style="margin:4px 0;color:var(--muted)"><b>Order check</b> (spread of total ΔH, kJ/mol, among breakdowns that end in the same fragments): ${hessLine}. Group additivity and the lookups are state functions, so their spread must be 0; a bond-dissociation cycle need not be.</p>` : ''}`;
}
async function treePick(id) {
  T.mol = id;
  $('dg-graph').innerHTML = '<p class="small" style="padding:16px">Loading the tree…</p>';
  const d = await treeData(id);
  if (T.mol !== id) return;
  T.d = d;
  if (!d) { $('dg-graph').innerHTML = '<p class="small" style="padding:16px">No tree data.</p>'; return; }
  [...$('dg-tmethod').querySelectorAll('[data-m]')].forEach((b) => { b.disabled = !d.trees[b.dataset.m]; });
  if (!d.trees[T.method]) T.method = 'brics';
  syncTreeControls();
  defaultExpand();
  drawTree();
  play();
}
function syncTreeControls() {
  [...$('dg-tmethod').querySelectorAll('[data-m]')].forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === T.method));
  $('dg-tmodel').value = T.model;
  $('dg-tpath').checked = T.path;
}
function wireTree() {
  $('dg-tmethod').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-m]');
    if (!b || b.disabled) return;
    T.method = b.dataset.m; syncTreeControls(); defaultExpand(); drawTree(); play();
  });
  $('dg-tmodel').addEventListener('change', (ev) => { T.model = ev.target.value; defaultExpand(); drawTree(); });
  $('dg-tpath').addEventListener('change', (ev) => { T.path = ev.target.checked; drawTree(); });
  $('dg-tplay').addEventListener('click', () => { drawTree(); play(); });
  $('dg-texpand').addEventListener('click', () => { const t = tree(); if (!t) return; t.nodes.forEach((_, n) => T.exp.add(n)); T.path = false; syncTreeControls(); drawTree(); play(); });
  $('dg-tcollapse').addEventListener('click', () => { T.exp = new Set([0]); drawTree(); });
}
function treesTable() {
  const s = S.d.summary, all = s.trees;
  if (!all) return;
  const rowsHtml = [];
  for (const m of S.d.molecules) {
    const per = all[m.id] || {};
    for (const method of ['brics', 'recap', 'rule', 'retro']) {
      const x = per[method];
      if (!x) continue;
      const c = x.easiest.cons, g = x.hess && x.hess.ga, a = x.hess && x.hess.alf;
      rowsHtml.push(`<tr data-go="${esc(m.id)}" data-m="${method}"><td>${esc(m.name)}</td><td>${TMETHOD[method]}</td><td>${x.nodes}${x.truncated ? '*' : ''}</td><td>${x.depth}</td><td>${x.leaves}</td><td>${c ? fmtH(c.total) : '<span class="miss">–</span>'}</td><td>${g ? g.max : '<span class="miss">–</span>'}</td><td>${a ? a.max : '<span class="miss">–</span>'}</td><td>${x.known_one_step === null || x.known_one_step === undefined ? '' : x.known_one_step ? '<span class="known">✓</span>' : x.known_reached ? '◐' : '<span class="miss">–</span>'}</td></tr>`);
    }
  }
  $('dg-trees-table').innerHTML = `<thead><tr><th>Molecule</th><th>Method</th><th>Fragments</th><th>Levels</th><th>Terminal</th><th>Easiest ΔH (consensus)</th><th>GA order spread</th><th>ALFABET order spread</th><th>Known route</th></tr></thead><tbody>${rowsHtml.join('')}</tbody>`;
  $('dg-trees-table').querySelectorAll('tr[data-go]').forEach((tr) => tr.addEventListener('click', () => {
    $('dg-class').value = ''; fillMolecules(); T.method = tr.dataset.m; pick(tr.dataset.go);
    $('dg-tree').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
  }));
  const k = s.known_routes_trees;
  if (k) $('dg-known-trees').innerHTML = `With the full iterative trees, <b>${k.one_step} of ${k.n}</b> documented routes appear as a single cut of the parent and <b>${k.reached}</b> have all their documented products somewhere in a tree (rules ${k.by_method.rule.one_step}/${k.by_method.rule.reached}, RECAP ${k.by_method.recap.one_step}/${k.by_method.recap.reached}, BRICS ${k.by_method.brics.one_step}/${k.by_method.brics.reached}; one cut / reached).`;
}
