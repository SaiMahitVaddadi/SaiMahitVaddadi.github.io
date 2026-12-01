// Data page: the Hugging Face collection, read from hf_datasets/ by site/build_data.py.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TIER = { 1: ['p1', '1 · public'], 2: ['p2', '2 · gated'], 3: ['p3', '3 · private'] };
const mb = (b) => (b ? (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`) : '—');
const isBuilt = (r) => r.bytes > 0;

let D;
const sortState = { dt: { k: 'tier', dir: 1 }, sv: { k: 'Class', dir: 1 } };

(async () => {
  D = await (await fetch('data/datasets.json')).json();
  $('dt-note').innerHTML = `<b>Read first.</b> ${esc(D.note)}`;
  tiers(); folders(); spaces(); survey();
})();

function tiers() {
  const by = (t) => D.tiers.filter((r) => r.tier === t);
  const desc = {
    1: 'Open licences (CC BY, MIT, GPL): upload as public repos, keep the attribution.',
    2: 'No licence in the source, ShareAlike or non-commercial: public but gated, so users accept the terms; removed if the authors object.',
    3: 'No redistribution allowed (NIST Kinetics, ReSpecTh, ATcT, …): scripts only, private repos, for development.',
  };
  $('dt-tiers').innerHTML = [1].map((t) => {
    const rs = by(t), built = rs.filter(isBuilt).length;
    return `<div class="dt-tier t${t}"><h3>Tier ${TIER[t][1]}</h3><div class="n">${rs.length}</div><p>${built} built here · ${rs.length - built} script or plan · ${mb(rs.reduce((a, r) => a + r.bytes, 0))}</p><p>${desc[t]}</p></div>`;
  }).join('');
}

function sortRows(rows, st) {
  return [...rows].sort((a, b) => {
    const x = a[st.k], y = b[st.k];
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true });
    return c * st.dir;
  });
}
function header(cols, st, id) {
  return `<thead><tr>${cols.map(([k, l]) => `<th data-k="${esc(k)}" data-t="${id}" aria-sort="${st.k === k ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}" scope="col">${esc(l)}</th>`).join('')}</tr></thead>`;
}
function bindSort(table, id, redraw) {
  table.onclick = (e) => { const th = e.target.closest('th[data-k]'); if (!th) return; const st = sortState[id]; st.dir = st.k === th.dataset.k ? -st.dir : 1; st.k = th.dataset.k; redraw(); };
}

function folders() {
  const draw = () => {
    const q = $('dt-q').value.trim().toLowerCase(), t = $('dt-tier').value, b = $('dt-built').value;
    const rows = D.tiers.filter((r) => (!t || String(r.tier) === t) && (!b || (b === 'built') === isBuilt(r)) &&
      (!q || [r.folder, r.licence, r.what, r.pretty_name].join(' ').toLowerCase().includes(q)));
    const cols = [['tier', 'Tier'], ['folder', 'Folder'], ['pretty_name', 'Dataset'], ['licence', 'Licence'], ['bytes', 'Status'], ['configs', 'Configs'], ['what', 'What is in it'], ['links', 'Source']];
    const st = sortState.dt;
    $('dt-table').innerHTML = header(cols, st, 'dt') + `<tbody>${sortRows(rows, st).map((r) => `<tr>
      <td><span class="pill ${TIER[r.tier][0]}">${TIER[r.tier][1]}</span></td>
      <td class="mono">${esc(r.folder)}</td>
      <td>${esc(r.pretty_name || '')}</td>
      <td>${esc(r.licence)}${r.gated ? ' · <i>gated</i>' : ''}</td>
      <td>${isBuilt(r) ? `<span class="built">built</span> · ${mb(r.bytes)}` : `<span class="script">${esc(r.data || 'script')}</span>`}</td>
      <td>${r.configs ?? ''}</td>
      <td>${esc(r.what)}</td>
      <td>${(r.links || []).filter((l) => !/huggingface\.co\/(settings|docs)/.test(l)).slice(0, 2).map((l) => `<a href="${esc(l)}" rel="noopener">${esc(l.replace(/^https?:\/\//, '').slice(0, 34))}</a>`).join('<br>')}</td>
    </tr>`).join('')}</tbody>`;
    $('dt-count').textContent = `${rows.length} of ${D.tiers.length} folders`;
  };
  ['dt-q', 'dt-tier', 'dt-built'].forEach((id) => $(id).addEventListener('input', draw));
  bindSort($('dt-table'), 'dt', draw);
  draw();
}

function spaces() {
  $('sp-table').innerHTML = `<thead><tr><th>Space</th><th>Model</th><th>Licence</th><th>Status</th></tr></thead><tbody>${D.spaces.map((s) => {
    const ok = /tested here/i.test(s.status) && !/untested/i.test(s.status);
    return `<tr><td class="mono">${esc(s.Space)}</td><td>${esc(s.model)}</td><td>${esc(s.licence)}</td><td>${ok ? '<span class="built">tested</span> — ' : '<span class="script">untested</span> — '}${esc(s.status)}</td></tr>`;
  }).join('')}</tbody>`;
  $('sp-models').textContent = `Model repos prepared: ${D.models.join(', ')}. Spaces run on Hugging Face's free CPU tier (they sleep when idle and take seconds to a couple of minutes to wake); always-on GPU hosting is a later, funded step.`;
}

function survey() {
  const inv = D.inventory, classes = [...new Set(inv.map((r) => r.Class))];
  if (D.survey_doc) $('sv-doc').href = D.survey_doc; else { const e = $('sv-doc'); if (e) e.replaceWith(document.createTextNode('the survey')); }
  $('sv-class').innerHTML += classes.map((c) => `<option>${esc(c)}</option>`).join('');
  // tier mix per class
  const col = { 1: '#1f8a4c', 2: '#e0b12a', 3: '#c2372b' };
  $('sv-bars').innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px 24px;margin:10px 0">${classes.map((c) => {
    const rs = inv.filter((r) => r.Class === c);
    const tier = (r) => (String(r.Tier).trim().startsWith('3') ? 3 : String(r.Tier).trim().startsWith('2') ? 2 : 1);
    const n = [1, 2, 3].map((t) => rs.filter((r) => tier(r) === t).length);
    return `<div><div class="small"><b>${esc(c)}</b> · ${rs.length}</div><div class="dt-bar" title="tier 1 / 2 / 3: ${n.join(' / ')}">${n.map((k, i) => (k ? `<span style="flex:${k};background:${col[i + 1]}"></span>` : '')).join('')}</div></div>`;
  }).join('')}</div><p class="small" style="color:var(--muted)">Bars: share of each class that is open (green), gated or unclear (amber), or not redistributable (red).</p>`;
  const draw = () => {
    const q = $('sv-q').value.trim().toLowerCase(), c = $('sv-class').value;
    const rows = inv.filter((r) => (!c || r.Class === c) && (!q || Object.values(r).join(' ').toLowerCase().includes(q)));
    const cols = D.inventory_columns.map((k) => [k, k]);
    $('sv-table').innerHTML = header(cols, sortState.sv, 'sv') + `<tbody>${sortRows(rows, sortState.sv).map((r) => `<tr>${D.inventory_columns.map((k) => `<td>${esc(r[k])}</td>`).join('')}</tr>`).join('')}</tbody>`;
    $('sv-count').textContent = `${rows.length} of ${inv.length} sources`;
  };
  ['sv-q', 'sv-class'].forEach((id) => $(id).addEventListener('input', draw));
  bindSort($('sv-table'), 'sv', draw);
  draw();
}
