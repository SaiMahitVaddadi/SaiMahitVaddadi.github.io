// Wires the Mechanism and Networks sections, the Draw section's automatic atom
// mapping, and the benchmark teaser. The Draw section itself is the inline script.
import { initMechanism, pick as pickMechanism, showFlow, apiBase } from './mechanism.js';
import { initNetworks } from './networks.js';
import { FORMATS, detect, selfiesToSmiles, parseXYZ, molblockAtoms, is3D, viewer3d } from './formats.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cache = new Map();
export const loadJSON = (url) => { if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url + ': ' + r.status); return r.json(); })); return cache.get(url); };
const getRDKit = () => (window.IRXN && window.IRXN.loadRDKit ? window.IRXN.loadRDKit().catch(() => null) : Promise.resolve(null));
const TOOL = { rxnmapper: 'RXNMapper', rxnmapper_v2: 'RXNMapper v2', localmapper: 'LocalMapper', chython_rxnmap: 'chython', slapmapper: 'SLAPMapper', synkit_aamapper: 'SynKit', aamutils: 'AAMUtils' };

let MECH = [];
async function boot() {
  try {
    MECH = await loadJSON('data/mechanisms.json');
    await initMechanism(MECH);
  } catch (e) { $('mx-canvas').innerHTML = `<p class="status err" style="padding:24px">Could not load the mechanism data: ${esc(e.message)}</p>`; }
  try {
    await initNetworks({ loadJSON, getRDKit, showMechanismFor });
  } catch (e) { console.error(e); $('nx-status').textContent = 'Could not load the networks: ' + e.message; }
  teaser();
  document.addEventListener('irxn:drawn', (e) => drawMapping(e.detail));
  if (window.IRXN && window.IRXN.last) drawMapping(window.IRXN.last);
}

// a reaction picked in the network explorer: open it in the Mechanism viewer
async function showMechanismFor(r) {
  const smi = r.smiles;
  const known = (r.mech_id && MECH.find((m) => m.id === r.mech_id)) || MECH.find((m) => strip(m.gold) === strip(smi));
  if (known) { pickMechanism(known); $('mechanism').scrollIntoView({ behavior: 'smooth' }); return; }
  await inferAndShow(smi, r.label);
}
const strip = (s) => String(s || '').replace(/:\d+\]/g, ']');

async function inferAndShow(smi, label, statusEl) {
  const base = apiBase();
  const say = (t, err) => { const el = statusEl || $('mx-cstatus'); el.className = 'status' + (err ? ' err' : ''); el.textContent = t; };
  if (base === null) { say('Inferring arrows for a new reaction needs the InteractiveRxn backend, which maps the reaction first. Run it locally and open this page with ?api=http://localhost:8000.', true); $('mx-smi').value = smi; $('mechanism').scrollIntoView({ behavior: 'smooth' }); return; }
  say('Mapping and inferring arrows…');
  try {
    const r = await fetch(base + '/api/mapping/electron-flow', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reaction: smi }) });
    const body = await r.json();
    if (!r.ok) throw new Error(body.detail || r.statusText);
    if (!body.available) { say(body.reason, true); return; }
    say(`Mapped by ${body.mapping_source}${body.mapping_confidence ? ' (' + body.mapping_confidence + ')' : ''}.`);
    showFlow(body.flow, label || 'Your reaction', body.mapped_reaction_smiles);
  } catch (e) { say('The backend did not answer (' + e.message + ').', true); }
}

// ------------------------------------------------------------ Draw: automatic atom mapping
async function drawMapping(d) {
  const box = $('dmap');
  if (!box) return;
  if (!d || !d.isRxn) { box.hidden = true; return; }
  box.hidden = false;
  const known = d.mechId ? MECH.find((m) => m.id === d.mechId) : MECH.find((m) => strip(m.gold) === strip(d.smiles));
  if (known) {
    const tools = Object.entries(known.tools || {});
    const ok = tools.filter(([, v]) => v.same).length;
    box.innerHTML = `<h3>Atom map</h3>
      <p class="small" style="margin-top:0">This reaction has a hand-checked atom map. We also ran ${tools.length} automatic mappers on it: <b>${ok} of ${tools.length}</b> matched the hand-checked map.</p>
      <div class="row">${tools.map(([t, v]) => `<span class="pill ${v.same ? 'ok' : 'bad'}" title="${esc(v.smiles)}">${TOOL[t] || t} ${v.same ? '✓' : '✗'}</span>`).join('')}</div>
      ${known.panel ? `<div class="dmap-panel">${known.panel}</div><p class="small" style="color:var(--muted)">Reaction centre at k = 1 from the hand-checked map. Highlighted atoms change bonds; the lighter ring is their first neighbours.</p>` : ''}
      <div class="row"><button type="button" class="btn" id="dmap-open">See its curved arrows →</button></div>`;
    $('dmap-open').onclick = () => { pickMechanism(known); $('mechanism').scrollIntoView({ behavior: 'smooth' }); };
    return;
  }
  const base = apiBase();
  if (base === null) {
    box.innerHTML = `<h3>Atom map</h3><p class="small" style="margin:0">Your reaction is drawn, but there’s no map to show yet. Mapping runs in the backend: <code>POST /api/mapping/map</code> tries every installed mapper (RXNMapper, LocalMapper, Indigo…) and only accepts a map when they agree. This static copy of the site has no backend. Run it locally (see <a href="#run">Run it yourself</a>) and open the page with <code>?api=http://localhost:8000</code> to map any reaction you type.</p>`;
    return;
  }
  box.innerHTML = '<h3>Atom map</h3><p class="status">Mapping with every installed mapper…</p>';
  try {
    const r = await fetch(base + '/api/mapping/map', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reaction: d.smiles }) });
    const m = await r.json();
    if (!r.ok) throw new Error(m.detail || r.statusText);
    const tools = (m.results || []).map((x) => `<span class="pill ${x.mapped_reaction_smiles ? '' : 'bad'}" title="${esc(x.mapped_reaction_smiles || x.error || '')}">${esc(x.tool || x.name)}</span>`).join('');
    box.innerHTML = `<h3>Atom map</h3><p class="small" style="margin-top:0"><b>${esc(m.confidence)}</b> — ${esc(m.reason)}</p><div class="row">${tools}</div>${m.mapped_reaction_smiles ? `<p class="mono small" style="word-break:break-all">${esc(m.mapped_reaction_smiles)}</p><p class="small">Reaction centre (map numbers): ${esc((m.center_map_numbers || []).join(', ') || '—')}</p><div class="row"><button type="button" class="btn" id="dmap-open">Infer curved arrows →</button></div>` : '<p class="small">No map was accepted, so no reaction centre is drawn.</p>'}`;
    if (m.mapped_reaction_smiles) $('dmap-open').onclick = () => inferAndShow(m.mapped_reaction_smiles, 'Your reaction');
  } catch (e) {
    box.innerHTML = `<h3>Atom map</h3><p class="status err">The backend did not answer (${esc(e.message)}).</p>`;
  }
}

// ------------------------------------------------------------ benchmark teaser
async function teaser() {
  try {
    const [B, X] = await Promise.all([loadJSON('data/benchmark.json'), loadJSON('data/bench_extra.json')]);
    const pct = (r) => (100 * r).toFixed(1) + '%';
    // same eight-run data the lesson uses (bench_extra.three_ways); AtomMap's literature-set point is circular
    // (that set comes from the AtomMap paper), so it is left out of the literature tile
    const NM = { atommap: 'AtomMap', rxnmapper_v2: 'RXNMapper v2', localmapper_202403: 'LocalMapper', 'rxnmapper_0.5.0': 'RXNMapper 0.5.0', rxnutils: 'rxnutils', agavechem: 'AgaveChem', chytorch: 'Chytorch-RxnMap', indigo: 'Indigo' };
    const TS = (X.three_ways && X.three_ways.summary) || {};
    const best = (s, skip) => Object.entries(TS).filter(([id, v]) => !skip.includes(id) && v[s] && v[s].heavy).map(([id, v]) => ({ tool: NM[id] || id, ...v[s].heavy, rate: v[s].heavy.k / v[s].heavy.n })).sort((a, b) => b.rate - a.rate)[0];
    const bi = best('indist', ['atommap']), br = best('rgd1', []);
    const h = X.hydrogen_study && X.hydrogen_study.rgd1;
    $('stats').innerHTML = [
      ['2,100', 'reactions with exactly known maps', '1,200 RGD1 · 400 RDB7 · 500 literature'],
      [pct(bi.rate), 'best exact rate, literature set (8 runs)', bi.tool + ' · ' + bi.k + '/' + bi.n],
      [pct(br.rate), 'best exact rate, RGD1 elementary steps (8 runs)', br.tool + ' · ' + br.k + '/' + br.n],
      h ? [pct(h.pass_rate), 'RGD1 steps whose bond changes survive dropping hydrogens', `${h.outcomes.pass}/${h.n_scored}`] : ['85.6%', 'exact when two mappers agree', '732/855 on RGD1'],
    ].map(([n, d, k]) => `<div class="stat"><div class="n">${n}</div><div class="d">${d}</div><div class="k">${k}</div></div>`).join('');
  } catch { /* teaser is optional */ }
}

// ------------------------------------------------------------ Draw: any representation in
const LABEL = Object.fromEntries(FORMATS);
async function drawAny(text, fmtSel, filename) {
  const st = $('draw-status'), I = window.IRXN;
  st.className = 'status'; st.textContent = 'Reading…';
  $('draw3d').hidden = true; $('draw3d').innerHTML = '';
  let fmt = fmtSel && fmtSel !== 'auto' ? fmtSel : detect(text, filename);
  const notes = [];
  const base = apiBase();
  const isRxnFmt = ['reaction_smiles', 'smirks', 'rxnfile'].includes(fmt);
  // 3D view straight from the coordinates, whatever happens to the 2D drawing
  try {
    if (fmt === 'xyz') { const m = parseXYZ(text); $('draw3d').hidden = false; viewer3d($('draw3d'), m, { label: 'XYZ structure' }); notes.push(`${m.atoms.length} atoms; bonds drawn from distances.`); }
    if (fmt === 'molfile') { const m = molblockAtoms(text); if (is3D(m.atoms)) { $('draw3d').hidden = false; viewer3d($('draw3d'), m, { label: 'Molfile structure' }); } }
  } catch (e) { notes.push('3D view unavailable: ' + e.message); }
  // formats the browser cannot finish on its own go to the backend when there is one
  const needsBackend = ['inchi', 'pdb', 'mol2', 'xyz', 'rinchi', 'reactseq'].includes(fmt);
  try {
    let svg = null, smiles = null, label = LABEL[fmt] || fmt, info = null;
    if (needsBackend || (fmt === 'rxnfile')) {
      if (base === null) {
        if (fmt === 'xyz') { st.className = 'status'; st.textContent = 'XYZ read: the 3D view is below. Drawing it in 2D needs bond orders, which the backend perceives (RDKit rdDetermineBonds). Run the backend and add ?api=http://localhost:8000 to get the 2D drawing.'; return; }
        throw new Error(`${label} needs the InteractiveRxn backend (POST /api/molecule/convert). Run it and open this page with ?api=http://localhost:8000.`);
      }
      const r = await fetch(base + '/api/molecule/convert', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, format: fmt, filename }) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.detail || r.statusText);
      notes.push(...(body.notes || []));
      if (body.coords3d && $('draw3d').hidden) { $('draw3d').hidden = false; viewer3d($('draw3d'), { atoms: body.coords3d, bonds: body.bonds3d || [] }, { label: label + ' structure' }); }
      text = body.molblock || body.smiles; fmt = body.kind === 'reaction' ? 'reaction_smiles' : body.molblock ? 'molfile' : 'smiles';
      smiles = body.smiles;
    }
    if (fmt === 'selfies') {
      const d = selfiesToSmiles(text);
      smiles = d.smiles; text = d.smiles; fmt = 'smiles';
      notes.push('SELFIES decoded in your browser' + (d.stereoDropped ? ' (stereo marks dropped; the backend keeps them)' : '') + `: ${smiles}`);
    }
    const RD = await I.loadRDKit();
    const opts = I.opts();
    if (fmt === 'smarts') {
      const q = RD.get_qmol(text);
      if (!q) throw new Error('RDKit could not read that SMARTS.');
      svg = q.get_svg_with_highlights(JSON.stringify({ ...opts, width: 460, height: 340 })); q.delete();
      notes.push('Drawn as a query: atoms and bonds are patterns, not a molecule.');
    } else if (['reaction_smiles', 'smirks', 'rxnfile'].includes(fmt) || isRxnFmt) {
      const rx = RD.get_rxn(text.replace('<=>', '>>'));
      if (!rx) throw new Error('RDKit could not read that reaction.');
      svg = rx.get_svg_with_highlights(JSON.stringify({ ...opts, width: 900, height: 280 })); rx.delete();
      if (fmt === 'smirks') notes.push('A SMIRKS is a transformation template, not a single reaction.');
    } else {
      const m = RD.get_mol(text);
      if (!m || !m.is_valid()) throw new Error('RDKit could not read that ' + label + '. Check brackets, ring closures and charges.');
      if (fmt === 'molfile' && m.has_coords() === 3) { try { m.set_new_coords(); } catch { /* keep given coords */ } }
      try { m.remove_hs_in_place(); } catch { /* fine */ }
      svg = m.get_svg_with_highlights(JSON.stringify({ ...opts, width: 460, height: 340 }));
      smiles = smiles || m.get_smiles();
      let d = {}; try { d = JSON.parse(m.get_descriptors()); } catch { /* none */ }
      info = { formula: d.MolecularFormula || undefined, amw: d.amw != null ? (+d.amw).toFixed(2) : undefined, NumHeavyAtoms: d.NumHeavyAtoms, NumRings: d.NumRings, NumRotatableBonds: d.NumRotatableBonds, CrippenClogP: d.CrippenClogP, TPSA: d.tpsa };
      m.delete();
    }
    I.show(svg, 'Your ' + label);
    I.showInfo(info);
    const isRxn = ['reaction_smiles', 'rxnfile'].includes(fmt);
    I.announce({ smiles: isRxn ? text : smiles, isRxn });
    st.className = 'status';
    st.textContent = `Read as ${label}${smiles && !isRxn ? ` → ${smiles}` : ''}. Drawn by ${base !== null && needsBackend ? 'the backend + ' : ''}RDKit.js in ${I.tplName()} style. ${notes.join(' ')}`;
  } catch (err) {
    st.className = 'status err';
    const m = String((err && err.message) || err);
    st.textContent = /load RDKit|initRDKitModule|WebAssembly/i.test(m)
      ? 'Live drawing needs RDKit.js, which this copy of the site doesn’t carry. Pick an example above, or run the site from the repo (see Run it yourself). ' + notes.join(' ')
      : m + (notes.length ? ' ' + notes.join(' ') : '');
    if (/>/.test(text)) window.IRXN.announce({ smiles: text, isRxn: true });
  }
}

function initDrawFormats() {
  const sel = $('fmt');
  if (!sel) return;
  sel.innerHTML = FORMATS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  window.IRXN.drawAny = drawAny;
  const ta = $('smiles');
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(260, ta.scrollHeight + 2) + 'px'; };
  ta.addEventListener('input', () => { window.IRXN.filename = null; grow(); });
  $('draw-file').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    ta.value = await f.text(); window.IRXN.filename = f.name; grow();
    sel.value = 'auto';
    drawAny(ta.value, 'auto', f.name);
  });
}

// ------------------------------------------------------------ full screen, with a way out
function fullScreen(panel, button) {
  const close = document.createElement('button');
  close.type = 'button'; close.className = 'btn fs-close'; close.innerHTML = '✕ Exit full screen <kbd>Esc</kbd>';
  panel.appendChild(close);
  const set = (on) => {
    panel.classList.toggle('fs-on', on); document.body.classList.toggle('fs-lock', on);
    button.setAttribute('aria-pressed', on); button.textContent = on ? 'Exit full screen' : 'Full screen';
    if (on) close.focus(); else button.focus();
    window.dispatchEvent(new Event('resize'));
  };
  button.addEventListener('click', () => set(!panel.classList.contains('fs-on')));
  close.addEventListener('click', () => set(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('fs-on')) set(false); });
}
function initFullScreen() {
  const nx = document.querySelector('#networks .nx-panel'), mx = document.querySelector('#mechanism .mx-main');
  for (const [panel, host] of [[nx, $('nx-copy')], [mx, $('mx-copy')]]) {
    if (!panel || !host) continue;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = 'Full screen'; b.setAttribute('aria-pressed', 'false');
    host.after(b);
    fullScreen(panel, b);
  }
}

initDrawFormats();
initFullScreen();
boot();
