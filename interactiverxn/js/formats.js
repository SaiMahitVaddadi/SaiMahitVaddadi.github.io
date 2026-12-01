// Every input representation the Draw section accepts, in the browser.
// Mirrors backend/src/interactiverxn/formats.py (which is used instead when the
// backend is connected, and which alone handles InChI, PDB, Mol2 and XYZ bond orders).

export const FORMATS = [
  ['auto', 'Auto-detect'], ['smiles', 'SMILES / CXSMILES'], ['selfies', 'SELFIES'], ['smarts', 'SMARTS (query)'],
  ['reaction_smiles', 'Reaction SMILES'], ['smirks', 'SMIRKS / reaction SMARTS'], ['molfile', 'Molfile / SDF'],
  ['xyz', 'XYZ (3D)'], ['inchi', 'InChI'], ['pdb', 'PDB'], ['mol2', 'Mol2'], ['rxnfile', 'MDL RXN file'],
  ['rinchi', 'RInChI (reaction InChI)'], ['reactseq', 'ReactSeq (editing-operation string)'],
];

export function detect(text, filename) {
  const t = text.trim();
  const ext = filename && filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';
  const byExt = { mol: 'molfile', sdf: 'molfile', sd: 'molfile', xyz: 'xyz', pdb: 'pdb', ent: 'pdb', mol2: 'mol2', rxn: 'rxnfile', smi: 'smiles', smiles: 'smiles', inchi: 'inchi', rinchi: 'rinchi', selfies: 'selfies', smarts: 'smarts', sma: 'smarts', smirks: 'smirks' };
  if (byExt[ext]) return byExt[ext];
  if (t.startsWith('$RXN')) return 'rxnfile';
  if (t.startsWith('RInChI=')) return 'rinchi';
  if (t.startsWith('InChI=')) return 'inchi';
  if (t.includes('@<TRIPOS>')) return 'mol2';
  if (/^(ATOM|HETATM)\s/m.test(t)) return 'pdb';
  if (text.includes('M  END')) return 'molfile';
  const lines = t.split(/\r?\n/);
  if (lines.length >= 3 && /^\d+$/.test(lines[0].trim())) return 'xyz';
  const first = (lines[0] || '').trim();
  const query = /\[[^\]]*(#\d|;|&|[A-Za-z]D\d|[A-Za-z]X\d|[A-Za-z]R\d|\*)[^\]]*\]|~/;
  if (first.includes('>>>') && first.includes('<>')) return 'reactseq';
  if (first.includes('>')) return query.test(first) ? 'smirks' : 'reaction_smiles';
  if (/^(\[[^\]]+\])+$/.test(first) && /\[(Branch|Ring|=?C\]|=?N\]|=?O\])/.test(first)) return 'selfies';
  if (query.test(first)) return 'smarts';
  return 'smiles';
}

// ------------------------------------------------------------ SELFIES -> SMILES
// After the reference decoder (aspuru-guzik-group/selfies v2, Apache-2.0): derive atoms
// while tracking the previous atom's remaining valence; [Branch n] / [Ring n] read a
// Q-number from the next n tokens. Stereo marks are dropped (reported to the caller).
const CAP = { H: 1, F: 1, Cl: 1, Br: 1, I: 1, B: 3, 'B+1': 2, 'B-1': 4, O: 2, 'O+1': 3, 'O-1': 1, N: 3, 'N+1': 4, 'N-1': 2, C: 4, 'C+1': 3, 'C-1': 3, P: 5, 'P+1': 4, 'P-1': 6, S: 6, 'S+1': 5, 'S-1': 5 };
const QIDX = ['[C]', '[Ring1]', '[Ring2]', '[Branch1]', '[=Branch1]', '[#Branch1]', '[Branch2]', '[=Branch2]', '[#Branch2]', '[O]', '[N]', '[=N]', '[=C]', '[#C]', '[S]', '[P]'];
const ORGANIC = new Set(['B', 'C', 'N', 'O', 'P', 'S', 'F', 'Cl', 'Br', 'I']);

export function selfiesToSmiles(selfies) {
  const tokens = selfies.trim().match(/\[[^\]]*\]|\./g);
  if (!tokens || tokens.join('') !== selfies.trim().replace(/\s+/g, '')) throw new Error('not SELFIES: every symbol must be in [brackets]');
  let stereoDropped = false;
  const atoms = [], bonds = new Map(); // key "i-j" -> order
  const bkey = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
  const used = (i) => { let n = 0; for (const [k, o] of bonds) { const [a, b] = k.split('-').map(Number); if (a === i || b === i) n += o; } return n; };
  const free = (i) => atoms[i].cap - used(i);
  const rings = [];
  let pos = 0;
  const parseAtom = (tok) => {
    let m = tok.match(/^\[([=#/\\]?)(\d*)([A-Z][a-z]?)(@{0,2})(H\d)?([+-]\d+)?\]$/);
    if (!m) return null;
    const [, b, iso, el, chir, h, chg] = m;
    if (chir || b === '/' || b === '\\') stereoDropped = true;
    const order = b === '=' ? 2 : b === '#' ? 3 : 1;
    const hc = h ? +h.slice(1) : 0, charge = chg ? +chg : 0;
    const key = charge ? `${el}${charge > 0 ? '+' : ''}${charge}` : el;
    const cap = Math.max(0, (CAP[key] ?? CAP[el] ?? 8) - hc);
    return { el, iso, hc, charge, order, cap, plain: !iso && !hc && !charge && ORGANIC.has(el) };
  };
  // one fragment at a time (split on '.'), exactly as selfies.decoder does
  let toks = [];
  const next = () => (pos < toks.length ? toks[pos++] : undefined);
  const readQ2 = (n) => { let q = 0; for (let i = 0; i < n; i++) { const t = next(); const v = t === undefined ? 0 : Math.max(0, QIDX.indexOf(t)); q = q * 16 + v; } return q; };
  function derive(maxDerive, initState, root) {
    let n = 0, state = initState, prev = root;
    while (state !== null && n < maxDerive) {
      const tok = next();
      if (tok === undefined) break;
      n += 1;
      let nextState = state;
      const br = tok.match(/^\[([=#]?)Branch(\d)\]$/), rg = tok.match(/^\[([=#]?|[-/\\]{1,2}[=#]?)Ring(\d)\]$/);
      if (tok === '[nop]') { /* no-op */ }
      else if (br) {
        if (state > 1) {
          const btype = br[1] === '=' ? 2 : br[1] === '#' ? 3 : 1;
          const binit = Math.min(state - 1, btype);
          nextState = state - binit;
          const q = readQ2(+br[2]);
          n += +br[2] + derive(q + 1, binit, prev);
        }
      } else if (rg) {
        if (state !== 0) {
          const rtype = /=/.test(rg[1]) ? 2 : /#/.test(rg[1]) ? 3 : 1;
          if (/[/\\]/.test(rg[1])) stereoDropped = true;
          const ro = Math.min(rtype, state);
          nextState = state - ro === 0 ? null : state - ro;
          const q = readQ2(+rg[2]);
          n += +rg[2];
          rings.push([Math.max(0, prev - (q + 1)), prev, ro]);
        }
      } else if (/eps/.test(tok)) {
        nextState = state === 0 ? 0 : null;
      } else {
        const a = parseAtom(tok);
        if (!a) throw new Error('unknown SELFIES symbol ' + tok);
        const i = atoms.length;
        const bo = state === 0 ? 0 : Math.min(a.order, state, a.cap);
        nextState = a.cap - bo === 0 ? null : a.cap - bo; // saturated: this branch / fragment ends
        atoms.push(a);
        if (bo > 0) bonds.set(bkey(prev, i), bo);
        prev = i;
      }
      if (nextState === null) break;
      state = nextState;
    }
    while (n < maxDerive && pos < toks.length) { pos++; n++; }
    return n;
  }
  let frag = [];
  for (const t of [...tokens, '.']) {
    if (t === '.') { toks = frag; pos = 0; derive(Infinity, 0, null); frag = []; } else frag.push(t);
  }
  for (const [a, b, o] of rings) {
    if (a === b) continue;
    const fa = free(a), fb = free(b);
    if (fa <= 0 || fb <= 0) continue;
    const o2 = Math.min(o, fa, fb), k = bkey(a, b);
    bonds.set(k, Math.min(3, (bonds.get(k) || 0) + o2));
  }
  return { smiles: writeSmiles(atoms, bonds), stereoDropped };
}

function writeSmiles(atoms, bonds) {
  const adj = atoms.map(() => []);
  for (const [k, o] of bonds) { const [a, b] = k.split('-').map(Number); adj[a].push([b, o]); adj[b].push([a, o]); }
  const sym = (a) => (a.plain ? a.el : `[${a.iso}${a.el}${a.hc ? 'H' + (a.hc > 1 ? a.hc : '') : ''}${a.charge ? (a.charge > 0 ? '+' : '-') + (Math.abs(a.charge) > 1 ? Math.abs(a.charge) : '') : ''}]`);
  const bs = (o) => (o === 2 ? '=' : o === 3 ? '#' : '');
  const seen = new Array(atoms.length).fill(false), ringNo = new Map();
  let nextRing = 1;
  // find ring-closure edges with a DFS first
  const closures = new Map(); // atom -> [[other, order, num]]
  const order = [], parent = new Array(atoms.length).fill(-1), visited = new Array(atoms.length).fill(0);
  const treeEdge = new Set();
  const dfs1 = (u) => { visited[u] = 1; for (const [v, o] of adj[u]) { if (v === parent[u] && !treeEdge.has(`${u}>${v}`)) { treeEdge.add(`${v}>${u}`); continue; } if (!visited[v]) { parent[v] = u; treeEdge.add(`${u}>${v}`); dfs1(v); } else if (visited[v] === 1 && v !== parent[u]) { const n = nextRing++; (closures.get(u) || closures.set(u, []).get(u)).push([v, o, n]); (closures.get(v) || closures.set(v, []).get(v)).push([u, o, n]); } } visited[u] = 2; order.push(u); };
  const parts = [];
  for (let s = 0; s < atoms.length; s++) if (!visited[s]) { dfs1(s); }
  const isClosure = (u, v) => (closures.get(u) || []).some((c) => c[0] === v);
  const write = (u) => {
    seen[u] = true;
    let out = sym(atoms[u]);
    for (const [v, o, n] of closures.get(u) || []) { out += (ringNo.has(n) ? '' : bs(o)) + (n > 9 ? '%' + n : n); ringNo.set(n, true); void v; }
    const kids = adj[u].filter(([v]) => !seen[v] && !isClosure(u, v) && parent[v] === u);
    kids.forEach(([v, o], i) => { const sub = bs(o) + write(v); out += i < kids.length - 1 ? '(' + sub + ')' : sub; });
    return out;
  };
  for (let s = 0; s < atoms.length; s++) if (!seen[s]) parts.push(write(s));
  return parts.join('.');
}

// ------------------------------------------------------------ 3D: XYZ, molfile coordinates
const RCOV = { H: 0.31, B: 0.84, C: 0.76, N: 0.71, O: 0.66, F: 0.57, Si: 1.11, P: 1.07, S: 1.05, Cl: 1.02, Br: 1.2, I: 1.39, Li: 1.28, Na: 1.66, Mg: 1.41, Al: 1.21, K: 2.03, Ca: 1.76, Fe: 1.32, Cu: 1.32, Zn: 1.22, Se: 1.2 };
export function parseXYZ(text) {
  const lines = text.trim().split(/\r?\n/);
  const n = +lines[0].trim();
  if (!Number.isInteger(n) || n <= 0) throw new Error('XYZ: the first line must be the atom count');
  const atoms = [];
  for (let i = 2; i < 2 + n; i++) {
    const f = (lines[i] || '').trim().split(/\s+/);
    if (f.length < 4) throw new Error(`XYZ: line ${i + 1} should be “El x y z”`);
    const el = f[0].replace(/\d+$/, '');
    atoms.push({ el: el[0].toUpperCase() + el.slice(1).toLowerCase(), x: +f[1], y: +f[2], z: +f[3] });
  }
  const bonds = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = atoms[i], b = atoms[j], d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    if (d < (RCOV[a.el] || 0.8) + (RCOV[b.el] || 0.8) + 0.4 && d > 0.4) bonds.push([i, j, 1]);
  }
  return { atoms, bonds, comment: lines[1] || '' };
}
export function molblockAtoms(block) {
  const L = block.split(/\r?\n/);
  const counts = L[3] || '';
  if (/V3000/.test(counts)) {
    const atoms = [], bonds = [];
    let mode = '';
    for (const l of L) {
      if (/BEGIN ATOM/.test(l)) mode = 'a'; else if (/END ATOM/.test(l)) mode = ''; else if (/BEGIN BOND/.test(l)) mode = 'b'; else if (/END BOND/.test(l)) mode = '';
      else if (mode === 'a') { const f = l.replace('M  V30', '').trim().split(/\s+/); atoms.push({ el: f[1], x: +f[2], y: +f[3], z: +f[4] }); }
      else if (mode === 'b') { const f = l.replace('M  V30', '').trim().split(/\s+/); bonds.push([+f[2] - 1, +f[3] - 1, +f[1]]); }
    }
    return { atoms, bonds };
  }
  const na = +counts.slice(0, 3), nb = +counts.slice(3, 6);
  const atoms = [], bonds = [];
  for (let i = 0; i < na; i++) { const l = L[4 + i]; atoms.push({ x: +l.slice(0, 10), y: +l.slice(10, 20), z: +l.slice(20, 30), el: l.slice(31, 34).trim() }); }
  for (let i = 0; i < nb; i++) { const l = L[4 + na + i]; bonds.push([+l.slice(0, 3) - 1, +l.slice(3, 6) - 1, +l.slice(6, 9)]); }
  return { atoms, bonds };
}
export const is3D = (atoms) => atoms.some((a) => Math.abs(a.z) > 1e-3);

// ------------------------------------------------------------ a small 3D viewer (drag to turn)
const CPK = { H: '#f2f2f2', C: '#3d3d3d', N: '#3050f8', O: '#ff0d0d', F: '#90e050', Cl: '#1ff01f', Br: '#a62929', I: '#940094', S: '#ffff30', P: '#ff8000', B: '#ffb5b5', Si: '#f0c8a0' };
export function viewer3d(host, mol, { label = '3D structure', trace = false, marks = [], focus = null, dim = false, hint = 'Drag to turn · it spins by itself until you do' } = {}) {
  host.innerHTML = `<div class="v3d"><canvas role="img" aria-label="${label}, drag to rotate"></canvas><p class="small v3d-hint">${hint}</p></div>`;
  const cv = host.querySelector('canvas'), g = cv.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // centre on the whole molecule, or on `focus` (atom indices, e.g. an active site) and frame it with some context
  const fo = focus && focus.length ? focus.map((i) => mol.atoms[i]).filter(Boolean) : mol.atoms;
  const cx = fo.reduce((t, a) => t + a.x, 0) / fo.length, cy = fo.reduce((t, a) => t + a.y, 0) / fo.length, cz = fo.reduce((t, a) => t + a.z, 0) / fo.length;
  const P = mol.atoms.map((a) => [a.x - cx, a.y - cy, a.z - cz]);
  let R = 1;
  if (focus && focus.length) { for (const i of focus) if (P[i]) R = Math.max(R, Math.hypot(...P[i])); R = R * 1.6 + 6; }
  else for (const p of P) R = Math.max(R, Math.hypot(...p));
  let rx = -0.4, ry = 0.6, spin = !reduced, drag = null, raf = 0;
  const size = () => { const w = host.clientWidth || 600, h = Math.min(420, Math.max(280, w * 0.55)); cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; cv.style.width = w + 'px'; cv.style.height = h + 'px'; return [w, h]; };
  let [W, H] = size();
  const draw = () => {
    const s = Math.min(W, H) / (2.6 * R);
    const cxr = Math.cos(rx), sxr = Math.sin(rx), cyr = Math.cos(ry), syr = Math.sin(ry);
    const Q = P.map(([x, y, z]) => { const x1 = x * cyr + z * syr, z1 = -x * syr + z * cyr; const y2 = y * cxr - z1 * sxr, z2 = y * sxr + z1 * cxr; return [W / 2 + x1 * s, H / 2 - y2 * s, z2]; });
    g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    g.clearRect(0, 0, W, H);
    const items = [];
    if (trace) {
      // protein C-alpha trace: one coloured line per residue pair, plus spheres on marked residues, back to front
      const lw = Math.max(2, Math.min(6, 3.2 * (focus && focus.length ? 2 : 1)));
      mol.bonds.forEach(([i, j]) => items.push({ z: (Q[i][2] + Q[j][2]) / 2, f: (z) => {
        g.strokeStyle = dim ? '#c9ccd2' : mol.atoms[i].c || '#2a5db0';
        const depth = Math.max(0.35, Math.min(1, 0.7 + 0.3 * z / R));
        g.globalAlpha = dim ? depth * 0.8 : depth;
        g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(Q[i][0], Q[i][1]); g.lineTo(Q[j][0], Q[j][1]); g.stroke();
      } }));
      for (const m of marks) {
        const i = m.i; if (!Q[i]) continue;
        items.push({ z: Q[i][2] + 0.5, f: () => {
          const [x, y] = Q[i], r = Math.max(4, Math.min(13, (m.r || 1.9) * s));
          const grd = g.createRadialGradient(x - r / 3, y - r / 3, r / 6, x, y, r);
          grd.addColorStop(0, '#fff'); grd.addColorStop(1, m.c);
          g.globalAlpha = 1; g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
          g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.stroke();
          if (m.t && (focus && focus.length)) { g.font = '600 11px system-ui, sans-serif'; g.fillStyle = '#111'; g.fillText(m.t, x + r + 2, y - r / 2); }
        } });
      }
      items.sort((a, b) => a.z - b.z).forEach((it) => it.f(it.z));
      g.globalAlpha = 1;
      return;
    }
    mol.bonds.forEach(([i, j, o]) => items.push({ z: (Q[i][2] + Q[j][2]) / 2, f: () => {
      const [x0, y0] = Q[i], [x1, y1] = Q[j];
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      const offs = o === 2 ? [-2.6, 2.6] : o === 3 ? [-4, 0, 4] : [0];
      g.strokeStyle = '#8a8f98'; g.lineWidth = 3; g.lineCap = 'round';
      for (const off of offs) { g.beginPath(); g.moveTo(x0 + nx * off, y0 + ny * off); g.lineTo(x1 + nx * off, y1 + ny * off); g.stroke(); }
    } }));
    mol.atoms.forEach((a, i) => items.push({ z: Q[i][2] + 0.01, f: () => {
      const r = (a.el === 'H' ? 0.22 : 0.34) * s * 0.9 + 2, [x, y, z] = Q[i];
      const shade = 0.75 + 0.25 * (z / R);
      const grd = g.createRadialGradient(x - r / 3, y - r / 3, r / 5, x, y, r);
      grd.addColorStop(0, '#fff'); grd.addColorStop(1, a.c || CPK[a.el] || '#d070d0');
      g.globalAlpha = Math.max(0.55, Math.min(1, shade));
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.globalAlpha = 1; g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke();
    } }));
    items.sort((a, b) => a.z - b.z).forEach((it) => it.f());
  };
  const loop = () => { if (spin) { ry += 0.008; draw(); } raf = requestAnimationFrame(loop); };
  cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; spin = false; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; ry += (e.clientX - drag[0]) * 0.01; rx += (e.clientY - drag[1]) * 0.01; drag = [e.clientX, e.clientY]; draw(); });
  cv.addEventListener('pointerup', () => { drag = null; });
  new ResizeObserver(() => { [W, H] = size(); draw(); }).observe(host);
  draw(); loop();
  return () => cancelAnimationFrame(raf);
}
