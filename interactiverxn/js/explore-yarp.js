// Explore · "Verify with YARP": the steps the search would send to YARP, the files to run it,
// and the SIMULATED active-learning curves (data/explore_yarp.json from site/build_explore.py).
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ARM = { al: ['σ × path usage (active learning)', '#1f8a4c'], random: ['random steps', '#e8913a'], none: ['no verification', '#999'] };
const METRIC = {
  mean_regret: ['Mean regret of the chosen path (kcal/mol, true barrier)', 1],
  mae_on_paths: ['Model error on the steps the paths use (kcal/mol)', 1],
  calls_to_success: ['Model calls per path found (lazy best-first)', 0],
  within_2sigma: ['Share of steps whose error is within 2σ', 2],
};

(async () => {
  const el = $('ex-yarp');
  if (!el) return;
  let d;
  try { d = await fetch('data/explore_yarp.json').then((r) => (r.ok ? r.json() : null)); } catch { d = null; }
  if (!d) { el.innerHTML = '<p class="small muted">No YARP batch has been built for this page yet.</p>'; return; }
  const tiers = Object.keys(d.batch || {});
  let tier = tiers[0], metric = 'mean_regret';
  const manifest = (t) => JSON.parse(d.batch[t]['manifest.json']);

  function batchHtml() {
    const m = manifest(tier), c = m.candidates;
    const files = Object.keys(d.batch[tier]);
    return `<div class="row" style="gap:8px;flex-wrap:wrap;margin:6px 0 10px">
        <span class="small">Tier</span><span class="seg" role="group" aria-label="YARP tier">${tiers.map((t) => `<button type="button" data-tier="${t}" aria-pressed="${t === tier}">${t === 'xtb' ? 'xTB (CREST → TS → IRC)' : 'xTB → DFT (ORCA)'}</button>`).join('')}</span>
        ${files.map((f) => `<button type="button" class="chip" data-dl="${esc(f)}">Download ${esc(f)}</button>`).join('')}
      </div>
      <p class="small">Start <b>${esc(m.start || '')}</b>: ${c.length} steps picked from the depth-3 network by σ × (1 + number of the model's best paths that use the step) — the rule from the plan. YARP characterises exactly these (enumeration off) and writes barriers at level <code>${esc(m.level)}</code>. YARP interfaces read at commit <code>${esc((m.yarp_commit || '').slice(0, 8))}</code>.</p>
      <div class="ex-tw" style="max-height:420px;overflow:auto"><table class="ex"><thead><tr><th>#</th><th>Step (YARP maps 0…N−1)</th><th style="text-transform:none">μ</th><th style="text-transform:none">σ</th><th>On paths</th></tr></thead><tbody>
      ${c.map((x) => `<tr><td>${x.line}</td><td class="mono" style="font-size:11px;word-break:break-all">${esc(x.yarp_rxn)}</td><td>${x.mu.toFixed(1)}</td><td>${x.sigma.toFixed(1)}</td><td>${x.usage}</td></tr>`).join('')}
      </tbody></table></div>
      <details style="margin-top:8px"><summary class="small">What to run</summary><pre class="mono" style="font-size:11.5px;white-space:pre-wrap;background:#f6f6f4;padding:8px;border-radius:6px">./run.sh                                   # yarp-init input.yaml, then yarp-loop in the background
yarp-out -ima verify.pkl results.csv       # when the loop reports no active tasks
python -m interactiverxn.explore.yarp_bridge ingest &lt;batch dir&gt;   # labels.json for the refit</pre>
      <p class="small muted">Edit <code>job_manager</code> in input.yaml for your cluster (scheduler, queue, container). Real verification runs on your machine or cluster; nothing on this page ran YARP, xTB or DFT.</p></details>`;
  }

  function chart() {
    const sim = d.sim;
    if (!sim) return '<p class="small muted">The simulated study has not been run yet.</p>';
    const [lab, dec] = METRIC[metric];
    const W = 520, H = 280, L = 50, B = 34, T = 62, R = 12;
    const arms = Object.keys(sim.arms);
    const pts = arms.map((a) => sim.arms[a].map((r) => [r.labels, r[metric]]).filter((p) => p[1] != null));
    const xs = pts.flat().map((p) => p[0]), ys = pts.flat().map((p) => p[1]);
    const x1 = Math.max(1, ...xs), y0 = Math.min(0, ...ys), y1 = Math.max(...ys) * 1.1 || 1;
    const X = (x) => L + ((W - L - R) * x) / x1, Y = (y) => H - B - ((H - B - T) * (y - y0)) / (y1 - y0);
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(lab)} vs verified labels"><line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="#999"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="#999"/>`;
    s += `<text x="${(L + W) / 2}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#555">verified labels so far (simulated)</text>`;
    [0, 0.5, 1].forEach((f) => { const yv = y0 + (y1 - y0) * f; s += `<text x="${L - 4}" y="${Y(yv) + 4}" font-size="10" text-anchor="end" fill="#777">${yv.toFixed(dec)}</text><text x="${X(x1 * f)}" y="${H - B + 14}" font-size="10" text-anchor="middle" fill="#777">${Math.round(x1 * f)}</text>`; });
    arms.forEach((a, i) => {
      const [nm, col] = ARM[a] || [a, '#333'];
      const p = pts[i];
      if (a === 'none') { const v = p[0] ? p[0][1] : null; if (v != null) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${col}" stroke-dasharray="5 4"/>`; } else s += `<polyline fill="none" stroke="${col}" stroke-width="2.4" points="${p.map((q) => `${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join(' ')}"/>${p.map((q) => `<circle cx="${X(q[0]).toFixed(1)}" cy="${Y(q[1]).toFixed(1)}" r="3" fill="${col}"><title>${esc(nm)}: ${q[1].toFixed(dec)} after ${q[0]} labels</title></circle>`).join('')}`;
      s += `<rect x="${L + 10}" y="${8 + i * 16}" width="12" height="3" fill="${col}"/><text x="${L + 28}" y="${13 + i * 16}" font-size="11" fill="#333">${esc(nm)}</text>`;
    });
    return s + '</svg>';
  }

  function rowOf(sim, a) {
    const rs = sim.arms[a], f = rs[0], l = rs[rs.length - 1];
    const fx = (v, n) => (v == null ? '–' : v.toFixed(n));
    return `<tr><td>${esc((ARM[a] || [a])[0])}</td><td>${l.labels}</td><td>${fx(f.mean_regret, 1)} → ${fx(l.mean_regret, 1)}</td><td>${fx(f.mae_on_paths, 1)} → ${fx(l.mae_on_paths, 1)}</td><td>${f.calls_to_success == null ? '–' : Math.round(f.calls_to_success)} → ${l.calls_to_success == null ? '–' : Math.round(l.calls_to_success)}</td><td>${(100 * f.within_2sigma).toFixed(0)}% → ${(100 * l.within_2sigma).toFixed(0)}%</td></tr>`;
  }

  function simHtml() {
    const sim = d.sim;
    if (!sim) return chart();
    const st = sim.setup;
    const row = (a) => rowOf(sim, a);
    return `<p class="small"><b style="color:#b3261e">Simulated.</b> ${esc(sim.note)} ${st.starts.length} starts, ${st.tasks} targets, ${st.steps.toLocaleString()} steps, ${st.rounds - 1} rounds of ${st.batch} requests, anchor batch ${st.anchor}, reservoir ${st.reservoir}.</p>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><span class="seg" role="group" aria-label="Metric">${Object.keys(METRIC).map((k) => `<button type="button" data-m="${k}" aria-pressed="${k === metric}">${esc(METRIC[k][0].split(' (')[0])}</button>`).join('')}</span></div>
      <div id="ex-yarp-chart">${chart()}</div>
      <div class="ex-tw"><table class="ex" style="margin-top:6px"><thead><tr><th>Selection</th><th>Labels</th><th>Regret</th><th>Error on paths</th><th>Calls / path</th><th style="text-transform:none">WITHIN 2σ</th></tr></thead><tbody>${Object.keys(sim.arms).map(row).join('')}</tbody></table></div>
      ${(d.sims || []).slice(1).map((o) => `<p class="small" style="margin:10px 0 2px"><b>Same study, seed ${o.setup.seed}</b> (another hidden truth and anchor batch)</p><div class="ex-tw"><table class="ex"><thead><tr><th>Selection</th><th>Labels</th><th>Regret</th><th>Error on paths</th><th>Calls / path</th><th style="text-transform:none">WITHIN 2σ</th></tr></thead><tbody>${Object.keys(o.arms).map((a) => rowOf(o, a)).join('')}</tbody></table></div>`).join('')}
      <p class="small muted">First → last round. Regret = true barrier of the model's chosen path minus the true best; the chosen path changes only because the model's barriers change. Code: <code>interactiverxn.explore.yarp_sim</code>.</p>`;
  }

  function render() {
    el.innerHTML = `<div class="ex-res"><div class="ex-card"><h3>Steps to send to YARP</h3>${tiers.length ? batchHtml() : '<p class="small muted">No batch exported.</p>'}</div><div class="ex-card"><h3>Does verifying the right steps help? (simulated)</h3>${simHtml()}</div></div>`;
    el.querySelectorAll('[data-tier]').forEach((b) => (b.onclick = () => { tier = b.dataset.tier; render(); }));
    el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { metric = b.dataset.m; render(); }));
    el.querySelectorAll('[data-dl]').forEach((b) => (b.onclick = () => {
      const f = b.dataset.dl, a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([d.batch[tier][f]], { type: f.endsWith('.json') ? 'application/json' : 'text/plain' }));
      a.download = `${tier}_${f}`; a.click();
    }));
  }
  render();
})();
