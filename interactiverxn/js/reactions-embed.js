// Map choices for the reaction explorer: which reaction fingerprint, and which 2D projection
// (UMAP, t-SNE, FloDR). Data: data/embeddings.json from examples/atom_mapping_gold/embed_2100.py.
// Swapping a map rewrites each row's xy and the robust plot extent, then redraws.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function extentOf(rows) {
  const pts = rows.filter((r) => r.xy).map((r) => r.xy);
  const q = (arr, f) => { const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.max(0, Math.round(f * (a.length - 1))))]; };
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const [ax, bx, ay, by] = [q(xs, 0.005), q(xs, 0.995), q(ys, 0.005), q(ys, 0.995)], px = (bx - ax) * 0.04, py = (by - ay) * 0.04;
  return [ax - px, bx + px, ay - py, by + py];
}

export async function initEmbed(S, redraw) {
  let E;
  try { E = await (await fetch('data/embeddings.json')).json(); } catch { return; }
  if (!E || !E.maps) return;
  const fpSel = $('rx-fp'), meSel = $('rx-proj');
  if (!fpSel || !meSel) return;
  const fps = Object.keys(E.fps), mes = Object.keys(E.methods);
  fpSel.innerHTML = fps.map((k) => `<option value="${k}" title="${esc(E.fps[k].note)}">${esc(E.fps[k].name)}</option>`).join('');
  meSel.innerHTML = mes.map((k) => `<option value="${k}">${esc(E.methods[k])}</option>`).join('');
  fpSel.value = fps.includes('drfp') ? 'drfp' : fps[0];
  meSel.value = mes.includes('umap') ? 'umap' : mes[0];
  const idx = new Map(E.ids.map((id, i) => [id, i]));
  const apply = () => {
    const key = `${fpSel.value}|${meSel.value}`, m = E.maps[key];
    if (!m) { $('rx-mapscore').textContent = 'This combination has not been computed.'; return; }
    for (const r of S.rows) { const i = idx.get(r.id); r.xy = i === undefined ? null : m.xy[i]; }
    S.ext = extentOf(S.rows);
    S.view = null;
    const f = E.fps[fpSel.value];
    $('rx-mapscore').innerHTML = `<b>${esc(f.name)} + ${esc(E.methods[meSel.value])}</b> (${esc(f.note)}; ${esc(f.metric)} distance). `
      + `Neighbours kept: <b>${(100 * m.knn10).toFixed(0)}%</b> of each reaction’s 10 nearest neighbours in fingerprint space are also among its 10 nearest on the map. `
      + `Trustworthiness: <b>${m.trust.toFixed(2)}</b> (1 = no reaction is placed among neighbours it does not really have).`;
    document.querySelectorAll('#rx-compare td[data-k]').forEach((tr) => tr.classList.toggle('sel', tr.dataset.k === key));
    redraw();
  };
  fpSel.addEventListener('change', apply);
  meSel.addEventListener('change', apply);
  // every map with its two scores; click a row to show that map
  const best = (k) => Math.max(...Object.values(E.maps).map((m) => m[k]));
  const bk = best('knn10'), bt = best('trust');
  $('rx-compare').innerHTML = `<table class="rx" style="width:auto"><thead><tr><th>Fingerprint</th>${mes.map((me) => `<th colspan="2">${esc(E.methods[me])}</th>`).join('')}</tr>
    <tr><th></th>${mes.map(() => '<th>kept</th><th>trust</th>').join('')}</tr></thead><tbody>${fps.map((fp) => `<tr><td title="${esc(E.fps[fp].note)}">${esc(E.fps[fp].name)}</td>${mes.map((me) => {
      const m = E.maps[`${fp}|${me}`];
      if (!m) return '<td>–</td><td>–</td>';
      return `<td data-k="${fp}|${me}" style="cursor:pointer${m.knn10 === bk ? ';font-weight:700' : ''}">${(100 * m.knn10).toFixed(0)}%</td><td data-k="${fp}|${me}" style="cursor:pointer${m.trust === bt ? ';font-weight:700' : ''}">${m.trust.toFixed(2)}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;
  $('rx-compare').addEventListener('click', (e) => {
    const td = e.target.closest('[data-k]'); if (!td) return;
    const [fp, me] = td.dataset.k.split('|'); fpSel.value = fp; meSel.value = me; apply();
  });
  apply();
}
