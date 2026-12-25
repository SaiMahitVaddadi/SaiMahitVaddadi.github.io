// InteractiveRxn: logic for the page's design-component template (see assets/dc.js)
window.__DC = (function () {
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { mode: 'A', maps: true, ex: 'aspirin', sty: 'acs', smiles: '', net: 'aspirin', step: 1, zoom: 'fit' }; }
  renderVals() {
    const S = this.state;
    const r3 = Math.sqrt(3) / 2;
    const benz = (cx, cy) => [[cx, cy - 1], [cx + r3, cy - 0.5], [cx + r3, cy + 0.5], [cx, cy + 1], [cx - r3, cy + 0.5], [cx - r3, cy - 0.5]].map(p => [p[0], p[1], '']);
    const ringBonds = (o, dbl) => [0, 1, 2, 3, 4, 5].map(k => [o + k, o + (k + 1) % 6, dbl.indexOf(k) >= 0 ? 2 : 1]);
    const M = {
      salicylic: { name: 'salicylic acid', atoms: benz(0, 0).concat([[r3 * 2, -1, ''], [r3 * 2, -2, 'O'], [r3 * 3, -0.5, 'OH'], [0, -2, 'OH']]), bonds: ringBonds(0, [0, 2, 4]).concat([[1, 6, 1], [6, 7, 2], [6, 8, 1], [0, 9, 1]]) },
      anhydride: { name: 'acetic anhydride', atoms: [[0, 0, ''], [r3, -0.5, ''], [r3, -1.5, 'O'], [2 * r3, 0, 'O'], [3 * r3, -0.5, ''], [3 * r3, -1.5, 'O'], [4 * r3, 0, '']], bonds: [[0, 1, 1], [1, 2, 2], [1, 3, 1], [3, 4, 1], [4, 5, 2], [4, 6, 1]] },
      aspirin: { name: 'aspirin', atoms: benz(0, 0).concat([[r3 * 2, -1, ''], [r3 * 2, -2, 'O'], [r3 * 3, -0.5, 'OH'], [0, -2, 'O'], [-r3, -2.5, ''], [-r3, -3.5, 'O'], [-2 * r3, -2, '']]), bonds: ringBonds(0, [0, 2, 4]).concat([[1, 6, 1], [6, 7, 2], [6, 8, 1], [0, 9, 1], [9, 10, 1], [10, 11, 2], [10, 12, 1]]) },
      acetic: { name: 'acetic acid', atoms: [[0, 0, ''], [r3, -0.5, ''], [r3, -1.5, 'O'], [2 * r3, 0, 'OH']], bonds: [[0, 1, 1], [1, 2, 2], [1, 3, 1]] },
      ethanol: { name: 'ethanol', atoms: [[0, 0, ''], [r3, -0.5, ''], [2 * r3, 0, 'OH']], bonds: [[0, 1, 1], [1, 2, 1]] },
      ester: { name: 'ethyl acetate', atoms: [[0, 0, ''], [r3, -0.5, ''], [r3, -1.5, 'O'], [2 * r3, 0, 'O'], [3 * r3, -0.5, ''], [4 * r3, 0, '']], bonds: [[0, 1, 1], [1, 2, 2], [1, 3, 1], [3, 4, 1], [4, 5, 1]] },
      water: { name: 'water', atoms: [[0, 0, 'H₂O']], bonds: [] },
      butadiene: { name: 'butadiene', atoms: [[0, 0, ''], [r3, -0.5, ''], [2 * r3, 0, ''], [3 * r3, -0.5, '']], bonds: [[0, 1, 2], [1, 2, 1], [2, 3, 2]] },
      ethylene: { name: 'ethylene', atoms: [[0, 0, ''], [1, 0, '']], bonds: [[0, 1, 2]] },
      cyclohexene: { name: 'cyclohexene', atoms: benz(0, 0), bonds: ringBonds(0, [1]) },
      dopamine: { name: 'dopamine', atoms: benz(0, 0).concat([[r3 * 2, -1, ''], [r3 * 3, -0.5, ''], [r3 * 4, -1, 'NH₂'], [0, 2, 'OH'], [-2 * r3, 1, 'HO']]), bonds: ringBonds(0, [0, 2, 4]).concat([[1, 6, 1], [6, 7, 1], [7, 8, 1], [3, 9, 1], [4, 10, 1]]) },
      phenol: { name: 'phenol', atoms: benz(0, 0).concat([[0, -2, 'OH']]), bonds: ringBonds(0, [0, 2, 4]).concat([[0, 6, 1]]) },
      co2: { name: 'carbon dioxide', atoms: [[0, 0, 'O'], [1, 0, 'C'], [2, 0, 'O']], bonds: [[0, 1, 2], [1, 2, 2]] }
    };
    const EX = {
      aspirin: { label: 'Aspirin synthesis', smi: 'OC(=O)c1ccccc1O.CC(=O)OC(C)=O>>CC(=O)Oc1ccccc1C(O)=O.CC(O)=O', left: ['salicylic', 'anhydride'], right: ['aspirin', 'acetic'], note: 'Salicylic acid and acetic anhydride give aspirin and acetic acid.' },
      kolbe: { label: 'Kolbe–Schmitt', smi: 'Oc1ccccc1.O=C=O>>OC(=O)c1ccccc1O', left: ['phenol', 'co2'], right: ['salicylic'], note: 'Phenol and carbon dioxide give salicylic acid.' },
      fischer: { label: 'Fischer esterification', smi: 'CC(O)=O.CCO>>CCOC(C)=O.O', left: ['acetic', 'ethanol'], right: ['ester', 'water'], note: 'Acetic acid and ethanol give ethyl acetate and water.' },
      diels: { label: 'Diels–Alder', smi: 'C=CC=C.C=C>>C1=CCCCC1', left: ['butadiene', 'ethylene'], right: ['cyclohexene'], note: 'Butadiene and ethylene close a six-membered ring.' },
      dopamine: { label: 'Dopamine', smi: 'NCCc1ccc(O)c(O)c1', left: ['dopamine'], right: [], note: 'A single molecule: dopamine.' }
    };
    const STY = {
      acs: { label: 'ACS 1996', w: 1.6, len: 26, size: 13, font: 'Arial, Helvetica, sans-serif', weight: 400, ink: '#122323', O: '#BD4238', N: '#3568B2', bg: '#FFFFFF', gap: 0.18 },
      acsbw: { label: 'ACS 1996, black and white', w: 1.6, len: 26, size: 13, font: 'Arial, Helvetica, sans-serif', weight: 400, ink: '#000000', O: '#000000', N: '#000000', bg: '#FFFFFF', gap: 0.18 },
      chemdraw: { label: 'ChemDraw classic', w: 1.1, len: 32, size: 14, font: 'Arial, Helvetica, sans-serif', weight: 400, ink: '#000000', O: '#D11F1F', N: '#1F3FD1', bg: '#FFFFFF', gap: 0.2 },
      wire: { label: 'Wireframe', w: 0.8, len: 28, size: 11, font: 'IBM Plex Mono, monospace', weight: 400, ink: '#4D5F5F', O: '#4D5F5F', N: '#4D5F5F', bg: '#F6FBFB', gap: 0.22 },
      present: { label: 'Presentation', w: 3, len: 34, size: 17, font: 'Bricolage Grotesque, sans-serif', weight: 700, ink: '#E3F0F0', O: '#F9786A', N: '#70A6F5', bg: '#0F1D1D', gap: 0.2 }
    };
    const st = STY[S.sty] || STY.acs;
    let exKey = S.ex, drawNote;
    if (S.smiles !== '' && S.smiles != null) {
      const hit = Object.keys(EX).find(k => EX[k].smi === S.smiles.trim());
      if (hit) { exKey = hit; drawNote = EX[hit].note; }
      else drawNote = 'This mockup draws the examples only. On the live site, RDKit (about 7 MB, loaded once) draws any valid SMILES in your browser and explains what’s wrong with an invalid one.';
    }
    const ex = EX[exKey] || EX.aspirin;
    if (!drawNote) drawNote = ex.note;
    const L = st.len, bonds = [], labels = [], ops = [];
    let cursor = 0; const pad = 1.1;
    const place = (key) => {
      const m = M[key]; const xs = m.atoms.map(a => a[0]), ys = m.atoms.map(a => a[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      const ox = cursor - minX + 0.4, oy = -(minY + maxY) / 2;
      const P = m.atoms.map(a => [(a[0] + ox) * L, (a[1] + oy) * L, a[2]]);
      const colorOf = (t) => /O/.test(t) ? st.O : /N/.test(t) ? st.N : st.ink;
      m.bonds.forEach(([i, j, o]) => {
        let [x1, y1] = P[i], [x2, y2] = P[j]; const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
        const t1 = P[i][2] ? 0.36 * L : 0, t2 = P[j][2] ? 0.36 * L : 0;
        x1 += ux * t1; y1 += uy * t1; x2 -= ux * t2; y2 -= uy * t2;
        const c = st.ink;
        if (o === 2) { const g = st.gap * L / 2, nx = -uy * g, ny = ux * g; bonds.push({ x1: (x1 + nx).toFixed(1), y1: (y1 + ny).toFixed(1), x2: (x2 + nx).toFixed(1), y2: (y2 + ny).toFixed(1), c, w: st.w }); bonds.push({ x1: (x1 - nx).toFixed(1), y1: (y1 - ny).toFixed(1), x2: (x2 - nx).toFixed(1), y2: (y2 - ny).toFixed(1), c, w: st.w }); }
        else bonds.push({ x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), c, w: st.w });
      });
      P.forEach(p => { if (p[2]) labels.push({ x: p[0].toFixed(1), y: p[1].toFixed(1), s: p[2], c: colorOf(p[2]), font: st.font, size: st.size, weight: st.weight }); });
      cursor += (maxX - minX) + 0.8;
    };
    const op = (kind) => {
      const x = (cursor + 0.6) * L;
      if (kind === '+') ops.push({ d: '', t: '+', tx: x.toFixed(1), ty: (st.size * 0.5).toFixed(1), c: st.ink, w: st.w, font: st.font, size: st.size * 1.6 });
      else { const x2 = x + 1.8 * L; ops.push({ d: 'M' + x.toFixed(1) + ' 0H' + x2.toFixed(1) + 'm-' + (0.3 * L).toFixed(1) + ' -' + (0.18 * L).toFixed(1) + 'l' + (0.3 * L).toFixed(1) + ' ' + (0.18 * L).toFixed(1) + 'l-' + (0.3 * L).toFixed(1) + ' ' + (0.18 * L).toFixed(1), t: '', tx: 0, ty: 0, c: st.ink, w: st.w, font: st.font, size: st.size }); cursor += 1.4; }
      cursor += 1.2;
    };
    ex.left.forEach((k, i) => { if (i) op('+'); place(k); });
    if (ex.right.length) { op('→'); ex.right.forEach((k, i) => { if (i) op('+'); place(k); }); }
    const totalW = (cursor + 0.2) * L, halfH = 3.6 * L;
    const drawBox = (-0.2 * L).toFixed(0) + ' ' + (-halfH).toFixed(0) + ' ' + totalW.toFixed(0) + ' ' + (2 * halfH).toFixed(0);
    const chip = (on) => 'font: 500 13px "IBM Plex Mono", monospace; border-radius: 999px; padding: 8px 14px; min-height: 38px; cursor: pointer; ' + (on ? 'background: #122323; color: #EEF8F8; border: 1px solid #122323' : 'background: #FFFFFF; color: #122323; border: 1px solid #C5D5D5');
    const exChips = Object.keys(EX).map(k => ({ label: EX[k].label, on: exKey === k && !(S.smiles && !Object.keys(EX).some(q => EX[q].smi === S.smiles.trim())), style: chip(exKey === k), pick: () => this.setState({ ex: k, smiles: EX[k].smi }) }));
    const styleChips = Object.keys(STY).map(k => ({ label: STY[k].label, on: S.sty === k, style: chip(S.sty === k), pick: () => this.setState({ sty: k }) }));

    const NETS = {
      aspirin: { label: 'Aspirin', species: ['phenol', 'CO₂', 'salicylic acid', 'acetic anhydride', 'aspirin', 'acetic acid'], rx: [[['phenol', 'CO₂'], ['salicylic acid'], 'Kolbe–Schmitt carboxylation'], [['salicylic acid', 'acetic anhydride'], ['aspirin', 'acetic acid'], 'acetylation']] },
      aldol: { label: 'Aldol cascade', species: ['acetaldehyde', '3-hydroxybutanal', 'crotonaldehyde', 'H₂O', 'H₂', 'butanal'], rx: [[['acetaldehyde'], ['3-hydroxybutanal'], 'aldol addition (two acetaldehydes)'], [['3-hydroxybutanal'], ['crotonaldehyde', 'H₂O'], 'dehydration'], [['crotonaldehyde', 'H₂'], ['butanal'], 'hydrogenation']] },
      nitration: { label: 'Aromatic nitration', species: ['benzene', 'nitrobenzene', 'aniline', 'acetic anhydride', 'acetanilide', 'acetic acid', 'p-nitroacetanilide'], rx: [[['benzene'], ['nitrobenzene'], 'nitration (HNO₃)'], [['nitrobenzene'], ['aniline'], 'reduction (H₂)'], [['aniline', 'acetic anhydride'], ['acetanilide', 'acetic acid'], 'acetylation'], [['acetanilide'], ['p-nitroacetanilide'], 'para nitration (HNO₃)']] },
      wgs: { label: 'Water–gas shift', species: ['CO', 'H₂O', 'CO₂', 'H₂'], rx: [[['CO', 'H₂O'], ['CO₂', 'H₂'], 'water–gas shift']] },
      glycolysis: { label: 'Glycolysis', species: ['glucose', 'G6P', 'F6P', 'F1,6BP', 'DHAP', 'GAP', '1,3-BPG', '3-PG', '2-PG', 'PEP', 'water', 'pyruvate'], rx: [[['glucose'], ['G6P'], 'hexokinase'], [['G6P'], ['F6P'], 'isomerase'], [['F6P'], ['F1,6BP'], 'phosphofructokinase'], [['F1,6BP'], ['DHAP', 'GAP'], 'aldolase'], [['DHAP'], ['GAP'], 'triose phosphate isomerase'], [['GAP'], ['1,3-BPG'], 'GAP dehydrogenase'], [['1,3-BPG'], ['3-PG'], 'phosphoglycerate kinase'], [['3-PG'], ['2-PG'], 'phosphoglycerate mutase'], [['2-PG'], ['PEP', 'water'], 'enolase'], [['PEP'], ['pyruvate'], 'pyruvate kinase']] }
    };
    const net = NETS[S.net] || NETS.aspirin, nR = net.rx.length;
    const stepIdx = Math.min(Math.max(1, S.step || 1), nR);
    const depth = {}; net.species.forEach(sp => depth[sp] = 0);
    for (let pass = 0; pass < 12; pass++) net.rx.forEach(([ins, outs]) => { const d = Math.max(...ins.map(x => depth[x])) + 1; outs.forEach(o => { if (depth[o] < d) depth[o] = d; }); });
    const cols = {}; net.species.forEach(sp => (cols[depth[sp]] = cols[depth[sp]] || []).push(sp));
    const colW = 230, rowH = 92, pos = {};
    const PER = 5, maxRows = Math.max(...Object.values(cols).map(a => a.length)), blockH = maxRows * rowH + 70;
    Object.keys(cols).forEach(c => cols[c].forEach((sp, i) => { const w = Math.max(70, sp.length * 8.4 + 28), cc = +c % PER, blk = Math.floor(+c / PER); pos[sp] = { x: cc * colW + 20, y: blk * blockH + i * rowH + 20 + (cc % 2) * 30, w }; }));
    const sel = net.rx[stepIdx - 1], inSel = new Set(sel[0].concat(sel[1]));
    const nNodes = net.species.map(sp => { const p = pos[sp], hot = inSel.has(sp), isIn = sel[0].indexOf(sp) >= 0; return { name: sp, x: p.x, y: p.y, w: p.w, cx: (p.x + p.w / 2).toFixed(1), cy: p.y + 20, fill: hot ? (isIn ? '#DCEFF0' : '#FCEFD2') : '#FFFFFF', stroke: hot ? (isIn ? '#007273' : '#AF7100') : '#9BB0AF', sw: hot ? 2.4 : 1.2 }; });
    const nEdges = [], nRxns = [];
    net.rx.forEach(([ins, outs], k) => {
      const all = ins.concat(outs).map(x => pos[x]);
      const ix = ins.map(x => pos[x].x + pos[x].w), ox = outs.map(x => pos[x].x);
      const rxRaw = (Math.max(...ix) + Math.min(...ox)) / 2, rx = Math.min(...ox) > Math.max(...ix) ? rxRaw : Math.max(...ix) + 40, ry = all.reduce((a, p) => a + p.y + 20, 0) / all.length;
      const on = k === stepIdx - 1;
      ins.forEach(x => { const p = pos[x]; nEdges.push({ d: 'M' + (p.x + p.w) + ' ' + (p.y + 20) + 'C' + (rx - 30) + ' ' + (p.y + 20) + ' ' + (rx - 40) + ' ' + ry + ' ' + (rx - 13) + ' ' + ry, c: on ? '#007273' : '#9BB0AF', w: on ? 2.4 : 1.2, cls: on ? 'm-flow' : '' }); });
      outs.forEach(x => { const p = pos[x]; nEdges.push({ d: 'M' + (rx + 13) + ' ' + ry + 'C' + (rx + 40) + ' ' + ry + ' ' + (p.x - 30) + ' ' + (p.y + 20) + ' ' + (p.x - 4) + ' ' + (p.y + 20), c: on ? '#AF7100' : '#9BB0AF', w: on ? 2.4 : 1.2, cls: on ? 'm-flow' : '' }); });
      nRxns.push({ n: k + 1, x: rx.toFixed(1), y: ry.toFixed(1), d: 'M' + rx + ' ' + (ry - 13) + 'L' + (rx + 13) + ' ' + ry + 'L' + rx + ' ' + (ry + 13) + 'L' + (rx - 13) + ' ' + ry + 'Z', fill: on ? '#D2492A' : '#3F5656', cls: on ? 'm-pulse' : '', pick: () => this.setState({ step: k + 1 }) });
    });
    const maxX = Math.max(...net.species.map(sp => pos[sp].x + pos[sp].w)) + 20, maxY = Math.max(...net.species.map(sp => pos[sp].y + 40)) + 50;
    const z = (S.zoom === 'fit' || !S.zoom) ? Math.min(1.1, 1080 / maxX) : S.zoom;
    const stepBtns = net.rx.map((r, k) => ({ n: k + 1, on: k === stepIdx - 1, aria: 'Step ' + (k + 1) + ': ' + r[2], style: 'font: 500 13px "IBM Plex Mono", monospace; width: 36px; height: 36px; border-radius: 6px; cursor: pointer; ' + (k === stepIdx - 1 ? 'background: #D2492A; color: #FFFFFF; border: 1px solid #D2492A' : 'background: #FFFFFF; color: #122323; border: 1px solid #C5D5D5'), pick: () => this.setState({ step: k + 1 }) }));
    const netChips = Object.keys(NETS).map(k => ({ label: NETS[k].label, on: S.net === k, style: chip(S.net === k), pick: () => this.setState({ net: k, step: 1, zoom: 'fit' }) }));
    const edgesCount = net.rx.reduce((a, r) => a + r[0].length + r[1].length, 0);
    const m = this.state.mode, maps = this.state.maps;
    const on = 'font: 500 13px "IBM Plex Mono", monospace; background: #122323; color: #EEF8F8; border: 1px solid #122323; border-radius: 999px; padding: 9px 14px; min-height: 40px; cursor: pointer';
    const off = 'font: 500 13px "IBM Plex Mono", monospace; background: transparent; color: #122323; border: 1px solid #C5D5D5; border-radius: 999px; padding: 9px 14px; min-height: 40px; cursor: pointer';
    const verdicts = {
      A: 'Mapper A: the acid’s C–OH bond breaks and the alcohol oxygen (7) bonds to the carbonyl carbon (2). Water carries oxygen 4. This matches the known mechanism.',
      B: 'Mapper B: the alcohol’s C–O bond breaks instead, and the acid oxygen (4) ends up in the ester. Every atom balances, so nothing looks wrong, but the reaction center is in the wrong place.',
      agree: 'Agreement check: A and B disagree on where oxygens 4 and 7 go, so this reaction is flagged for review rather than trusted. On RGD1 steps, keeping only reactions where two tools agree gave 85.6% exact maps.'
    };
    return {
      drawBox, drawBg: st.bg, dBonds: bonds, dLabels: labels, dOps: ops, drawNote, drawLabel: 'Drawing in ' + st.label + ' style: ' + ex.note,
      smiles: S.smiles === '' ? ex.smi : S.smiles, setSmiles: (e) => this.setState({ smiles: e.target.value }), drawIt: () => this.setState({ smiles: (this.state.smiles === '' ? ex.smi : this.state.smiles) }),
      exChips, styleChips, netChips, nNodes, nEdges, nRxns, stepBtns,
      netBox: '0 0 ' + maxX + ' ' + maxY, netW: Math.round(maxX * z), netH: Math.round(maxY * z), zoomPct: Math.round(z * 100) + '%',
      zoomIn: () => this.setState({ zoom: Math.min(2, z + 0.2) }), zoomOut: () => this.setState({ zoom: Math.max(0.4, z - 0.2) }), zoomFit: () => this.setState({ zoom: 'fit' }),
      stepTitle: 'Step ' + stepIdx + ' · ' + sel[2] + ':', stepText: sel[0].join(' + ') + ' → ' + sel[1].join(' + '),
      netLabel: net.label + ' reaction network, ' + net.species.length + ' species and ' + nR + ' reactions. Selected step ' + stepIdx + ': ' + sel[0].join(' + ') + ' gives ' + sel[1].join(' + '),
      netMeta: net.label + ': ' + net.species.length + ' species · ' + nR + ' reaction' + (nR > 1 ? 's' : '') + ' · ' + edgesCount + ' edges',
      isA: m === 'A', isB: m === 'B', isAgree: m === 'agree',
      btnA: m === 'A' ? on : off, btnB: m === 'B' ? on : off, btnAgree: m === 'agree' ? on : off,
      hiA: m === 'A' || m === 'agree', hiB: m === 'B' || m === 'agree',
      mapsA: maps && m !== 'B', mapsB: maps && m === 'B',
      showMaps: maps, mapsLabel: maps ? 'Hide atom maps' : 'Show atom maps',
      verdict: verdicts[m],
      figLabel: 'Acetic acid plus ethanol gives ethyl acetate plus water. ' + verdicts[m],
      pickA: () => this.setState({ mode: 'A' }),
      pickB: () => this.setState({ mode: 'B' }),
      pickAgree: () => this.setState({ mode: 'agree' }),
      toggleMaps: () => this.setState({ maps: !this.state.maps })
    };
  }
}
return Component;
})();
