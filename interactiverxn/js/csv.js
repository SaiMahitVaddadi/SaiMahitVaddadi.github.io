// CSV of reactions -> network, in the browser. Same columns the backend's
// ingest/reactions_csv.py reads (label, reaction_smiles, notes), plus optional
// barrier / dG / dH columns (kcal/mol or kJ/mol — whatever you use, the labels say so).

export function parseCSV(text) {
  const rows = [];
  let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',' || c === '\t') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(f); f = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else f += c;
  }
  row.push(f);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

const ALIASES = {
  smiles: ['reaction_smiles', 'smiles', 'rxn', 'reaction', 'rxn_smiles', 'aam', 'mapped_rxn'],
  label: ['label', 'name', 'id', 'step'],
  notes: ['notes', 'note', 'comment', 'description'],
  barrier: ['barrier', 'ea', 'dg_ts', 'dgts', 'activation', 'dg‡', 'dE_TS'],
  dG: ['dg', 'delta_g', 'dg_rxn', 'dh', 'delta_h', 'dh_rxn', 'de'],
};

// canon(smiles) -> canonical key or null; returns {net, rejected}
export function csvToNetwork(text, name, canon) {
  const rows = parseCSV(text.trim());
  if (!rows.length) return { error: 'The file is empty.' };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = {};
  for (const [k, names] of Object.entries(ALIASES)) col[k] = head.findIndex((h) => names.includes(h));
  let body = rows.slice(1);
  if (col.smiles < 0) {
    // no header: guess the column that has '>' in it
    const guess = rows[0].findIndex((c) => c.includes('>'));
    if (guess < 0) return { error: 'No reaction SMILES column found. Name one of: ' + ALIASES.smiles.join(', ') + '.' };
    col.smiles = guess; body = rows;
  }
  const species = new Map(), reactions = [], rejected = [];
  const sp = (raw) => {
    const key = (canon && canon(raw)) || raw;
    if (!species.has(key)) species.set(key, { id: key, smiles: key, label: key.length > 22 ? key.slice(0, 20) + '…' : key, raw });
    return key;
  };
  body.forEach((r, i) => {
    const smi = (r[col.smiles] || '').trim();
    const line = i + (body === rows ? 1 : 2);
    if (!smi) { rejected.push({ line, why: 'empty reaction SMILES' }); return; }
    const rev = smi.includes('<=>');
    const parts = smi.replace('<=>', '>>').split('>');
    if (parts.length !== 3) { rejected.push({ line, why: 'not a reaction (needs A>>B or A>agents>B)' }); return; }
    const [L, , Rt] = parts;
    if (!L || !Rt) { rejected.push({ line, why: 'missing reactants or products' }); return; }
    const bad = [...L.split('.'), ...Rt.split('.')].filter((m) => canon && canon(m) === null);
    if (bad.length) { rejected.push({ line, why: 'unreadable SMILES: ' + bad.slice(0, 2).join(', ') }); return; }
    const num = (k) => (col[k] >= 0 && r[col[k]] !== undefined && r[col[k]].trim() !== '' && !isNaN(+r[col[k]]) ? +r[col[k]] : null);
    reactions.push({
      id: 'r' + reactions.length, label: (col.label >= 0 && r[col.label]) || 'Step ' + (reactions.length + 1),
      r: [...new Set(L.split('.').map(sp))], p: [...new Set(Rt.split('.').map(sp))], rev, smiles: smi,
      notes: col.notes >= 0 ? r[col.notes] || '' : '', barrier: num('barrier'), dG: num('dG'), mapped: /:\d+\]/.test(smi),
    });
  });
  if (!reactions.length) return { error: 'No usable rows. ' + rejected.slice(0, 3).map((x) => `line ${x.line}: ${x.why}`).join('; ') };
  return { net: { id: 'csv', name: name || 'Your CSV', kind: 'csv', species: [...species.values()], reactions }, rejected };
}
