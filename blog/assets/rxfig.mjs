// rxfig — small animated SVG figures for the "Reaction data, honestly" series.
// One module for the blog and InteractiveRxn: each <figure class="rxf" data-rxfig="fig/x.json"> gets drawn
// from its JSON spec, animates once when scrolled into view, redraws on resize, and carries a data table.
// No dependencies. Reaction panels lazy-load InteractiveRxn's renderer from ./irxn/.
// Mahit Vaddadi, 2026.

const NS = 'http://www.w3.org/2000/svg';
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => RM.matches;
const THEME = window.RXFIG_THEME || {}; // pages may set the palette before loading this module
const INK = THEME.ink || '#1a1a1a', MUT = THEME.muted || '#6b6660', RULE = THEME.rule || '#d9d4cb', BG = THEME.bg || '#faf8f3', ACC = THEME.accent || '#b33a1a';
const BASE = new URL('.', import.meta.url).href;
export const config = { appBase: window.RXFIG_APP || null }; // where InteractiveRxn is hosted (links hidden when null)

// ------------------------------------------------------------------ small utilities
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f1 = (v) => Math.round(v * 10) / 10;
const fmtN = (v) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : String(+(+v).toPrecision(4)));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function tween(dur, fn, delay = 0, e = ease) {
  if (reduced()) { fn(1); return Promise.resolve(); }
  return new Promise((res) => {
    let t0 = null;
    const step = (ts) => {
      if (t0 === null) t0 = ts + delay;
      const t = Math.max(0, Math.min(1, (ts - t0) / dur));
      if (ts >= t0) fn(e(t));
      if (t < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}
const wait = (ms) => (reduced() ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));
function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (tag === 'text' && k === 'fill') e.style.fill = v; // beat the stylesheet's default text colour
    else e.setAttribute(k, v);
  }
  if (parent) parent.appendChild(e);
  return e;
}
function txt(parent, x, y, s, attrs = {}) { const t = el('text', { x, y, ...attrs }, parent); t.textContent = s; return t; }
function h(tag, attrs = {}, html = '') { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (html) e.innerHTML = html; return e; }
function seeded(i) { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }

// scales
function scale(d0, d1, r0, r1, kind = 'lin', lin = 1) {
  if (kind === 'log') { const a = Math.log10(d0), b = Math.log10(d1); const f = (v) => r0 + (Math.log10(Math.max(v, d0 * 1e-3)) - a) / (b - a) * (r1 - r0); f.kind = 'log'; f.d = [d0, d1]; return f; }
  if (kind === 'symlog') { const tr = (v) => Math.sign(v) * Math.log10(1 + Math.abs(v) / lin); const a = tr(d0), b = tr(d1); const f = (v) => r0 + (tr(v) - a) / (b - a) * (r1 - r0); f.kind = 'symlog'; f.d = [d0, d1]; f.lin = lin; return f; }
  const f = (v) => r0 + (v - d0) / (d1 - d0 || 1) * (r1 - r0); f.kind = 'lin'; f.d = [d0, d1]; return f;
}
function ticks(sc, n = 5) {
  const [a, b] = sc.d;
  if (sc.kind === 'log') { const out = []; for (let e = Math.ceil(Math.log10(a) - 1e-9); e <= Math.floor(Math.log10(b) + 1e-9); e++) out.push(10 ** e); return out; }
  if (sc.kind === 'symlog') { const out = [0]; for (let e = Math.log10(sc.lin); 10 ** e <= b; e += 1) out.push(10 ** e); return out.filter((v) => v >= a && v <= b); }
  const span = b - a, step0 = span / n, mag = 10 ** Math.floor(Math.log10(step0)), r = step0 / mag;
  const step = (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * mag;
  const out = []; for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}
const tickLabel = (v, sc) => (sc.kind === 'log' || sc.kind === 'symlog' ? (v === 0 ? '0' : v >= 1e3 || v < 1e-2 ? `10${sup(Math.round(Math.log10(v)))}` : fmtN(v)) : fmtN(v));
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (n) => String(n).split('').map((c) => SUP[c] || c).join('');

function axisX(g, sc, y, x0, x1, label, opts = {}) {
  const ax = el('g', { class: 'rxf-axis' }, g), nT = opts.n || Math.max(2, Math.min(5, Math.floor(Math.abs(x1 - x0) / 45)));
  if (!opts.noGrid) for (const v of ticks(sc, nT)) el('line', { x1: sc(v), x2: sc(v), y1: opts.top ?? 0, y2: y, class: 'rxf-grid' }, ax);
  el('line', { x1: x0, x2: x1, y1: y, y2: y, class: 'rxf-base' }, ax);
  for (const v of ticks(sc, nT)) txt(ax, sc(v), y + 15, opts.fmt ? opts.fmt(v) : tickLabel(v, sc), { class: 'rxf-tick', 'text-anchor': 'middle' });
  if (label) txt(ax, (x0 + x1) / 2, y + 34, label, { class: 'rxf-label', 'text-anchor': 'middle' });
}
function axisY(g, sc, x, y0, y1, label, opts = {}) {
  const ax = el('g', { class: 'rxf-axis' }, g);
  for (const v of ticks(sc, opts.n || 5)) {
    if (!opts.noGrid) el('line', { x1: x, x2: opts.right ?? x, y1: sc(v), y2: sc(v), class: 'rxf-grid' }, ax);
    txt(ax, x - 6, sc(v) + 4, opts.fmt ? opts.fmt(v) : tickLabel(v, sc), { class: 'rxf-tick', 'text-anchor': 'end' });
  }
  if (label) { const t = txt(ax, 0, 0, label, { class: 'rxf-label', 'text-anchor': 'middle', transform: `translate(${opts.lx ?? 12},${(y0 + y1) / 2}) rotate(-90)` }); }
}
function wrapText(s, max) { // split a long label into lines of at most max chars
  const words = String(s).split(' '); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) lines.push(cur); return lines;
}

// ------------------------------------------------------------------ tooltip + focusable marks
function tipper(box) {
  const t = h('div', { class: 'rxf-tip', role: 'status', 'aria-live': 'polite' }); t.hidden = true; box.appendChild(t);
  const show = (mark, html) => {
    t.innerHTML = html; t.hidden = false;
    const b = box.getBoundingClientRect(), m = mark.getBoundingClientRect();
    let x = m.left + m.width / 2 - b.left, y = m.top - b.top - 8;
    t.style.left = `${Math.max(6, Math.min(b.width - 6, x))}px`; t.style.top = `${y}px`;
    t.classList.toggle('below', y < 40); if (y < 40) t.style.top = `${m.bottom - b.top + 8}px`;
  };
  const hide = () => { t.hidden = true; };
  return (mark, html, focus = true) => {
    mark.addEventListener('pointerenter', () => show(mark, html));
    mark.addEventListener('pointerleave', hide);
    if (focus) { mark.setAttribute('tabindex', '0'); mark.setAttribute('role', 'img'); mark.setAttribute('aria-label', html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()); mark.addEventListener('focus', () => show(mark, html)); mark.addEventListener('blur', hide); }
  };
}

// ------------------------------------------------------------------ figure types
// each: (svgHost, spec, W, ctx) -> { height, play: async () => void }; draws at final state when ctx.still
const T = {};

T.dumbbell = (host, s, W, ctx) => {
  const facet = ctx.state.facet || s.facets[0].key;
  const n = s.rows.length, rowH = 32, top = 10, labW = Math.min(170, W * 0.36), x0 = labW + 8, x1 = W - 46, H = top + n * rowH + 48 + 40;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const sc = scale(s.x.min, s.x.max, x0, x1);
  axisX(svg, sc, top + n * rowH + 4, x0, x1, s.x.label, { top });
  const tip = ctx.tip, anims = [];
  s.rows.forEach((r, i) => {
    const v = r.vals[facet]; if (!v) return;
    const y = top + i * rowH + rowH / 2, ca = s.colorA || r.color || ACC, cb = s.colorB || r.color || ACC;
    const ll = wrapText(r.label, Math.max(10, Math.floor(labW / 6.9)));
    ll.slice(0, 2).forEach((l, q) => txt(svg, labW, y + 4 + (q - (Math.min(2, ll.length) - 1) / 2) * 13, q === 1 && ll.length > 2 ? l + '…' : l, { class: 'rxf-cat', 'text-anchor': 'end', 'font-size': ll.length > 1 ? 12 : 13.5 }));
    if (v.ref != null) el('line', { x1: sc(v.ref), x2: sc(v.ref), y1: y - 9, y2: y + 9, stroke: '#2980b9', 'stroke-width': 2.2 }, svg);
    const ln = el('line', { x1: sc(v.a), x2: sc(v.a), y1: y, y2: y, stroke: s.arrow ? cb : RULE, 'stroke-width': s.arrow ? 2 : 4, 'stroke-linecap': 'round' }, svg);
    const head = s.arrow ? el('path', { d: '', fill: cb }, svg) : null;
    const A = el('circle', { cx: sc(v.a), cy: y, r: 0, fill: ca }, svg);
    const Bc = el('circle', { cx: sc(v.a), cy: y, r: 0, fill: s.arrow ? cb : BG, stroke: cb, 'stroke-width': s.arrow ? 0 : 2 }, svg);
    const lab = txt(svg, sc(v.b) + (v.b >= v.a ? 9 : -9), y + 4, `${v.b}`, { class: 'rxf-val', 'text-anchor': v.b >= v.a ? 'start' : 'end', opacity: 0 });
    const labA = txt(svg, sc(v.a) + (v.b >= v.a ? -9 : 9), y + 4, `${v.a}`, { class: 'rxf-val rxf-dim', 'text-anchor': v.b >= v.a ? 'end' : 'start', opacity: 0 });
    const hit = el('rect', { x: x0, y: y - rowH / 2, width: x1 - x0, height: rowH, fill: 'transparent' }, svg);
    tip(hit, `<b>${esc(r.label)}</b><br>${esc(s.a)}: ${v.a}%${v.ka != null ? ` (${v.ka.toLocaleString()}/${v.na.toLocaleString()})` : ''}<br>${esc(s.b)}: ${v.b}%${v.kb != null ? ` (${v.kb.toLocaleString()}/${v.nb.toLocaleString()})` : ''}${v.ref != null ? `<br>${esc(s.ref)}: ${v.ref}%` : ''}`);
    const setB = (t) => {
      const x = sc(v.a + (v.b - v.a) * t);
      Bc.setAttribute('cx', x); ln.setAttribute('x2', s.arrow ? x - Math.sign(v.b - v.a) * 6 : x);
      if (head) { const d = Math.sign(v.b - v.a) || 1; head.setAttribute('d', t > 0.05 ? `M${x} ${y}l${-8 * d} -4.5v9z` : ''); }
    };
    anims.push(async () => {
      await tween(260, (t) => { A.setAttribute('r', 5.5 * t); labA.setAttribute('opacity', t); }, i * 55);
      Bc.setAttribute('r', s.arrow ? 0 : 5.5);
      await tween(800, setB, 120, easeIO);
      lab.setAttribute('opacity', 1);
    });
    if (ctx.still) { A.setAttribute('r', 5.5); Bc.setAttribute('r', s.arrow ? 0 : 5.5); setB(1); lab.setAttribute('opacity', 1); labA.setAttribute('opacity', 1); }
  });
  // legend: one line each
  const cA = s.colorA || MUT, cB = s.colorB || MUT, fitL = (t) => (t.length * 6.3 > W - 40 ? t.slice(0, Math.floor((W - 40) / 6.3)) + '…' : t);
  el('circle', { cx: 13, cy: H - 30, r: 5, fill: cA }, svg); txt(svg, 24, H - 26, fitL(s.a), { class: 'rxf-tick' });
  if (s.arrow) el('path', { d: `M8 ${H - 12}h10l-4 -3v6z`, fill: cB, stroke: cB }, svg); else el('circle', { cx: 13, cy: H - 12, r: 5, fill: BG, stroke: cB, 'stroke-width': 2 }, svg);
  txt(svg, 24, H - 8, fitL(s.b), { class: 'rxf-tick' });
  return { height: H, play: () => Promise.all(anims.map((f) => f())) };
};

T.bars = (host, s, W, ctx) => {
  const horiz = s.orient === 'h', cats = s.cats, ns = s.series.length;
  const fmt = (v) => (s.fmt || '{v}').replace('{v}', fmtN(v));
  let H, svg, sc, bars = [];
  const tip = ctx.tip;
  const hatch = (svg, col) => { const id = `h${Math.random().toString(36).slice(2, 8)}`; const p = el('pattern', { id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, el('defs', {}, svg)); el('rect', { width: 6, height: 6, fill: BG }, p); el('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: col, 'stroke-width': 2.2 }, p); return `url(#${id})`; };
  if (horiz) {
    const labW = Math.min(210, W * 0.42), x0 = labW + 10, x1 = W - 70, top = 6, maxL = Math.max(...cats.map((c) => wrapText(c, Math.max(14, Math.floor(labW / 7.2))).length)), rowH = Math.max(34, 10 + ns * 13, maxL * 13 + 8);
    H = top + cats.length * rowH + 46;
    svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
    sc = scale(s.x.min ?? 0, s.x.max, x0, x1, s.log ? 'log' : 'lin');
    axisX(svg, sc, top + cats.length * rowH + 2, x0, x1, s.x.label, { top });
    cats.forEach((c, i) => {
      const lines = wrapText(c, Math.max(14, Math.floor(labW / 7.2)));
      lines.forEach((ln, k) => txt(svg, labW, top + i * rowH + rowH / 2 + 4 + (k - (lines.length - 1) / 2) * 13, ln, { class: 'rxf-cat', 'text-anchor': 'end' }));
      s.series.forEach((se, j) => {
        const bh = (rowH - 10) / ns, y = top + i * rowH + 5 + j * bh, v = se.vals[i], col = (se.colors && se.colors[i]) || se.color;
        const r = el('rect', { x: x0, y, height: bh - 2, width: 0, fill: se.hatch ? hatch(svg, col) : col, stroke: se.hatch ? col : 'none', rx: 2 }, svg);
        const lab = txt(svg, x0 + 4, y + bh / 2 + 3, fmt(v), { class: 'rxf-val', opacity: 0 });
        tip(r, `<b>${esc(c)}</b><br>${esc(se.label)}: ${se.tips ? esc(se.tips[i]) : fmt(v)}`);
        bars.push({ i, j, set: (t) => { const w = Math.max(0, (sc(v) - x0) * t); r.setAttribute('width', w); lab.setAttribute('x', x0 + w + 5); lab.setAttribute('opacity', t > 0.6 ? 1 : 0); } });
      });
    });
  } else {
    const left = 54, x1 = W - 10, top = 14, ph = Math.min(260, Math.max(180, W * 0.42)), base = top + ph;
    H = base + 62;
    svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
    const vmax = s.y.max ?? Math.max(...s.series.flatMap((x) => x.vals)) * 1.18;
    sc = scale(s.y.min ?? 0, vmax, base, top);
    axisY(svg, sc, left, base, top, s.y.label, { right: x1 });
    const bw = (x1 - left) / cats.length;
    cats.forEach((c, i) => {
      const cx = left + bw * (i + 0.5);
      txt(svg, cx, base + 16, c, { class: 'rxf-tick', 'text-anchor': 'middle' });
      if (s.catNote) txt(svg, cx, base + 30, s.catNote[i], { class: 'rxf-tick rxf-dim', 'text-anchor': 'middle' });
      s.series.forEach((se, j) => {
        const w = Math.min(34, (bw * 0.78) / ns), x = cx - (w * ns) / 2 + j * w, v = se.vals[i], col = (se.colors && se.colors[i]) || se.color;
        const r = el('rect', { x: x + 1, width: w - 2, y: base, height: 0, fill: se.hatch ? hatch(svg, col) : col, stroke: se.hatch ? col : 'none', rx: 2 }, svg);
        const lab = txt(svg, x + w / 2, base, ns > 1 && W < 500 ? '' : (s.pctOf ? `${fmtN(v)}` : fmt(v)), { class: 'rxf-val', 'text-anchor': 'middle', opacity: 0 });
        tip(r, `<b>${esc(c)}</b><br>${esc(se.label)}: ${se.tips ? esc(se.tips[i]) : fmt(v)}${s.catNote ? `<br>${esc(s.catNote[i])}` : ''}`);
        bars.push({ i, j, set: (t) => { const yv = base + (sc(v) - base) * t; r.setAttribute('y', yv); r.setAttribute('height', base - yv); lab.setAttribute('y', yv - 5); lab.setAttribute('opacity', t > 0.6 ? 1 : 0); } });
      });
    });
  }
  if (s.legend) {
    H += 22; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
    let lx = 10; for (const L of s.legend) { el('rect', { x: lx, y: H - 15, width: 11, height: 11, fill: L.color, rx: 2 }, svg); txt(svg, lx + 16, H - 6, L.label, { class: 'rxf-tick' }); lx += 30 + L.label.length * 6.4; }
  }
  if (ctx.still) bars.forEach((b) => b.set(1));
  return { height: H, play: () => Promise.all(bars.map((b) => tween(700, b.set, b.j * 380 + b.i * 70))) };
};

T.slope = (host, s, W, ctx) => {
  const which = ctx.state.group || 'all';
  const top = 16, H = 330, base = H - 44, xa = Math.max(110, W * 0.26), xb = W - Math.max(110, W * 0.26);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const sc = scale(s.y.min, s.y.max, base, top);
  axisY(svg, sc, 46, base, top, s.y.label, { right: W - 10 });
  txt(svg, xa, base + 22, s.aLabel, { class: 'rxf-label', 'text-anchor': 'middle' });
  txt(svg, xb, base + 22, s.bLabel, { class: 'rxf-label', 'text-anchor': 'middle' });
  const items = [];
  for (const g of s.groups) {
    if (which !== 'all' && which !== g.key) continue;
    g.lines.forEach((l, i) => {
      const p = el('line', { x1: xa, y1: sc(l.a), x2: xa, y2: sc(l.a), stroke: g.color, 'stroke-opacity': 0.28, 'stroke-width': 1.3 }, svg);
      const ca = el('circle', { cx: xa, cy: sc(l.a), r: 0, fill: g.color }, svg), cb = el('circle', { cx: xb, cy: sc(l.b), r: 0, fill: g.color }, svg);
      const hit = el('line', { x1: xa, y1: sc(l.a), x2: xb, y2: sc(l.b), stroke: 'transparent', 'stroke-width': 9 }, svg);
      hit.addEventListener('pointerenter', () => { p.setAttribute('stroke-opacity', 1); p.setAttribute('stroke-width', 2.6); });
      hit.addEventListener('pointerleave', () => { p.setAttribute('stroke-opacity', 0.28); p.setAttribute('stroke-width', 1.3); });
      ctx.tip(hit, `<b>${esc(l.label)}</b> · ${esc(g.label)}<br>right when partner disagrees: ${l.a}% (n = ${l.na})<br>right when partner agrees: ${l.b}% (n = ${l.nb})<br>they agree on ${l.agree}% of steps`, false);
      items.push({ d: i * 18, set: (t) => { p.setAttribute('x2', xa + (xb - xa) * t); p.setAttribute('y2', sc(l.a) + (sc(l.b) - sc(l.a)) * t); ca.setAttribute('r', 3); cb.setAttribute('r', t > 0.95 ? 3 : 0); } });
    });
    const P = g.pooled;
    const pl = el('line', { x1: xa, y1: sc(P.disagree), x2: xa, y2: sc(P.disagree), stroke: g.color, 'stroke-width': 4.5, 'stroke-linecap': 'round' }, svg);
    const la = txt(svg, xa - 10, sc(P.disagree) + 4, `${P.disagree}%`, { class: 'rxf-val rxf-strong', 'text-anchor': 'end', fill: g.color, opacity: 0 });
    const lb = txt(svg, xb + 10, sc(P.agree) + 4, `${P.agree}%`, { class: 'rxf-val rxf-strong', fill: g.color, opacity: 0 });
    ctx.tip(pl, `<b>All pairs pooled</b> · ${esc(g.label)}<br>${P.disagree}% → ${P.agree}%`);
    items.push({ d: 900, set: (t) => { pl.setAttribute('x2', xa + (xb - xa) * t); pl.setAttribute('y2', sc(P.disagree) + (sc(P.agree) - sc(P.disagree)) * t); la.setAttribute('opacity', 1); lb.setAttribute('opacity', t > 0.9 ? 1 : 0); } });
  }
  txt(svg, W - 12, top + 4, 'thick line: all pairs pooled', { class: 'rxf-tick rxf-dim', 'text-anchor': 'end' });
  if (ctx.still) items.forEach((it) => it.set(1));
  return { height: H, play: () => Promise.all(items.map((it) => tween(650, it.set, it.d, easeIO))) };
};

T.scatter = (host, s, W, ctx) => {
  if (s.views) { const k = s.viewAxes.map((a) => ctx.state[a.key] ?? a.opts[0][0]).join('|'); s = { ...s, ...(s.views[k] || {}) }; }
  const small = s.small, left = 58, right = W - (small ? 12 : 16), top = 14;
  const ph = small ? Math.min(300, W * 0.9) : Math.min(340, Math.max(230, W * 0.55)), base = top + ph, H = base + 48;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const ys = s.points.map((p) => p.y), xs = s.points.map((p) => p.x);
  const xk = s.x.log ? 'log' : 'lin', yk = s.y.symlog ? 'symlog' : s.y.log ? 'log' : 'lin';
  const sx = scale(s.x.min ?? Math.min(...xs), s.x.max ?? Math.max(...xs), left, right, xk);
  const sy = scale(s.y.min ?? (yk === 'symlog' ? 0 : Math.min(...ys)), s.y.max ?? Math.max(...ys) * 1.05, base, top, yk, s.y.symlog || 1);
  axisX(svg, sx, base, left, right, s.x.label, { top }); axisY(svg, sy, left, base, top, s.y.label, { right });
  if (s.diag) el('line', { x1: sx(sx.d[0]), y1: sy(sx.d[0]), x2: sx(sx.d[1]), y2: sy(sx.d[1]), stroke: MUT, 'stroke-dasharray': '4 4' }, svg);
  const byId = new Map(s.points.filter((p) => p.id).map((p) => [p.id, p]));
  const placed = [];
  const marks = s.points.map((p, i) => {
    const eb = p.xerr ? el('line', { x1: sx(p.x - p.xerr), x2: sx(p.x + p.xerr), y1: sy(p.y), y2: sy(p.y), stroke: p.color || ACC, 'stroke-width': 1.3, opacity: 0 }, svg) : null;
    const c = el('circle', { cx: sx(p.x), cy: sy(p.y), r: 0, fill: p.color || ACC, 'fill-opacity': small ? 0.45 : 0.95, stroke: small ? 'none' : BG, 'stroke-width': small ? 0 : 1.5 }, svg);
    let lab = null, trail = null;
    if (p.annot && !small) {
      const lines = wrapText(p.annot, W < 520 ? 22 : 30);
      const bw = Math.max(...lines.map((l) => l.length)) * 6.3, bh = lines.length * 13;
      const px0 = sx(p.x), py0 = sy(p.y);
      const cands = [[10, -6 - bh / 2 + 6, 'start'], [10, 16, 'start'], [10, -bh - 4, 'start'], [-10, -6 - bh / 2 + 6, 'end'], [-10, 16, 'end'], [-10, -bh - 4, 'end']];
      let pick = cands[0];
      for (const c of cands) {
        const x0b = c[2] === 'start' ? px0 + c[0] : px0 + c[0] - bw, y0b = py0 + c[1] - 10;
        const box = [x0b, y0b, x0b + bw, y0b + bh];
        const inside = box[0] >= left && box[2] <= right + 4 && box[1] >= 0 && box[3] <= base;
        const clash = placed.some((q) => !(box[2] < q[0] || box[0] > q[2] || box[3] < q[1] || box[1] > q[3])) || s.points.some((q) => { const qx = sx(q.x), qy = sy(q.y); return q !== p && qx > box[0] - 4 && qx < box[2] + 4 && qy > box[1] - 4 && qy < box[3] + 4; });
        if (inside && !clash) { pick = c; placed.push(box); break; }
      }
      lab = el('text', { x: px0 + pick[0], y: py0 + pick[1], class: 'rxf-annot', 'text-anchor': pick[2], opacity: 0 }, svg);
      lines.forEach((ln, k) => { const ts = el('tspan', { x: px0 + pick[0], dy: k ? 13 : 0 }, lab); ts.textContent = ln; });
    } else if (p.label && !small && !p.annot) {
      lab = txt(svg, sx(p.x) - 9, sy(p.y) + 4, p.label, { class: 'rxf-annot rxf-dim', 'text-anchor': 'end', opacity: 0 });
    }
    const from = p.from && s.moveFrom ? byId.get(p.from) : null;
    if (from) trail = el('line', { x1: sx(from.x), y1: sy(from.y), x2: sx(from.x), y2: sy(from.y), stroke: p.color, 'stroke-dasharray': '3 3', 'stroke-opacity': 0.7 }, svg);
    if (p.tip && !small) ctx.tip(c, esc(p.tip));
    const r = p.r || 4;
    const set = (t) => {
      if (from) { const x = sx(from.x) + (sx(p.x) - sx(from.x)) * t, y = sy(from.y) + (sy(p.y) - sy(from.y)) * t; c.setAttribute('cx', x); c.setAttribute('cy', y); trail.setAttribute('x2', x); trail.setAttribute('y2', y); c.setAttribute('r', r); }
      else c.setAttribute('r', r * Math.min(1, t * 1.6));
      if (eb) eb.setAttribute('opacity', t);
      if (lab) lab.setAttribute('opacity', t > 0.85 ? 1 : 0);
    };
    return { p, set, i, from: !!from };
  });
  if (s.note) txt(svg, right, Math.max(10, top - 4), s.note, { class: 'rxf-tick rxf-dim rxf-note', 'text-anchor': 'end' });
  if (ctx.still) marks.forEach((m) => m.set(1));
  const play = () => {
    if (small) return Promise.all(marks.map((m) => tween(380, m.set, seeded(m.i) * 900)));
    const order = s.appear ? marks.slice().sort((a, b) => a.p.x - b.p.x) : marks;
    return Promise.all(order.map((m, k) => (m.from ? tween(1000, m.set, 700 + k * 120, easeIO) : tween(420, m.set, s.appear ? k * 650 : k * 90))));
  };
  return { height: H, play };
};

T.hist = (host, s, W, ctx) => {
  const left = 56, right = W - 22, top = 18, ph = Math.min(250, Math.max(170, W * 0.4)), base = top + ph;
  let H = base + 50;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const E = s.edges, xk = s.xlog ? 'log' : 'lin';
  const sx = scale(E[0], E[E.length - 1], left, right, xk);
  const ymax = Math.max(...s.series.flatMap((x) => x.counts)) * 1.12;
  const sy = scale(0, ymax, base, top);
  axisX(svg, sx, base, left, right, s.x.label, { top, fmt: s.xlog ? (v) => (v >= 1 ? fmtN(v) : `10${sup(Math.round(Math.log10(v)))}`) : undefined });
  axisY(svg, sy, left, base, top, s.y.label, { right, n: 4 });
  const items = [];
  s.series.forEach((se, j) => {
    if (se.style === 'step') {
      let d = `M${sx(E[0])} ${base}`;
      se.counts.forEach((c, i) => { d += `L${sx(E[i])} ${sy(c)}L${sx(E[i + 1])} ${sy(c)}`; });
      d += `L${sx(E[E.length - 1])} ${base}`;
      const id = `c${Math.random().toString(36).slice(2, 8)}`;
      const cp = el('clipPath', { id }, el('defs', {}, svg)); const cr = el('rect', { x: left, y: 0, width: 0, height: H }, cp);
      el('path', { d, fill: 'none', stroke: se.color, 'stroke-width': 2.2, 'clip-path': `url(#${id})` }, svg);
      items.push({ d: 300 + j * 250, dur: 1100, set: (t) => cr.setAttribute('width', (right - left) * t) });
    } else {
      se.counts.forEach((c, i) => {
        if (!c) return;
        const x = sx(E[i]), w = Math.max(1, sx(E[i + 1]) - x - 1);
        const r = el('rect', { x, width: w, y: base, height: 0, fill: se.color, 'fill-opacity': 0.85 }, svg);
        ctx.tip(r, `${esc(se.label)}: <b>${c.toLocaleString()}</b><br>${s.centers ? `${f1((E[i] + E[i + 1]) / 2)}` : `${fmtN(E[i])} – ${fmtN(E[i + 1])}`}`, false);
        items.push({ d: i * 18, dur: 520, set: (t) => { const y = base + (sy(c) - base) * t; r.setAttribute('y', y); r.setAttribute('height', base - y); } });
      });
    }
  });
  (s.vlines || []).forEach((v, k) => {
    const x = sx(v.x); el('line', { x1: x, x2: x, y1: top, y2: base, stroke: INK, 'stroke-dasharray': '4 3', 'stroke-width': 1 }, svg);
    const flip = x > right - v.label.length * 6.6 - 8;
    txt(svg, flip ? x - 4 : x + 4, top + 2 + k * 13, v.label, { class: 'rxf-tick', 'text-anchor': flip ? 'end' : 'start' });
  });
  if (s.callout) {
    const cg = el('g', { class: 'rxf-callout', opacity: 0 }, svg);
    const lines = s.callout.flatMap((c) => wrapText(c, W < 520 ? 30 : 46));
    const cx = W < 520 ? left + 8 : left + (right - left) * 0.06, cy = top + 34;
    lines.forEach((l, k) => txt(cg, cx, cy + k * 15, l, { class: 'rxf-annot' }));
    items.push({ d: 900, dur: 500, set: (t) => cg.setAttribute('opacity', t) });
  }
  if (s.series.length > 1 || s.series[0].style === 'step') {
    const lg = el('g', {}, svg); let yy = H + 4;
    H += 16 * s.series.length + 4; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
    s.series.forEach((se) => { el('rect', { x: left, y: yy - 9, width: 12, height: 10, fill: se.style === 'step' ? 'none' : se.color, stroke: se.color, 'stroke-width': 2 }, lg); txt(lg, left + 18, yy, se.label, { class: 'rxf-tick' }); yy += 16; });
  }
  if (ctx.still) items.forEach((it) => it.set(1));
  return { height: H, play: () => Promise.all(items.map((it) => tween(it.dur, it.set, it.d))) };
};

T.heatmap = (host, s, W, ctx) => {
  const n = s.rows.length, m = s.cols.length;
  const longest = Math.min(26, Math.max(...s.cols.map((c) => c.length)));
  const labW = Math.min(170, W * 0.3), x0 = labW + 6, cell = Math.max(14, Math.min(46, (W - x0 - 8 - longest * 6.3 * Math.cos((55 * Math.PI) / 180) * 0.6) / m));
  const top = Math.round(longest * 6.3 * Math.sin((55 * Math.PI) / 180) + 16);
  const H = top + n * cell + 10;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const vals = s.values.flat().filter((v) => v != null);
  const vmax = s.vmax ?? Math.max(...vals);
  const level = (v) => (s.scale === 'log' ? Math.log10(v + 1) / Math.log10(vmax + 1) : Math.min(1, v / vmax));
  const maxTxt = Math.max(...s.values.flat().filter((v) => v != null).map((v) => (s.fmt != null ? v.toFixed(s.fmt) : fmtN(v)).length));
  const fs = Math.max(7, Math.min(11, (cell - 4) / (maxTxt * 0.62)));
  s.cols.forEach((c, j) => { const t = txt(svg, 0, 0, c.length > 26 ? c.slice(0, 24) + '…' : c, { class: 'rxf-tick', 'text-anchor': 'start', transform: `translate(${x0 + j * cell + cell / 2 + 3},${top - 6}) rotate(-55)` }); });
  s.rows.forEach((r, i) => txt(svg, labW, top + i * cell + cell / 2 + 4, r.length > 30 ? r.slice(0, 28) + '…' : r, { class: 'rxf-tick', 'text-anchor': 'end' }));
  const items = [];
  s.values.forEach((row, i) => row.forEach((v, j) => {
    const x = x0 + j * cell, y = top + i * cell;
    if (v == null) { el('rect', { x: x + 1, y: y + 1, width: cell - 2, height: cell - 2, fill: i === j ? '#efebe3' : 'none' }, svg); return; }
    const lv = level(v);
    const r = el('rect', { x: x + 1, y: y + 1, width: cell - 2, height: cell - 2, fill: s.color, 'fill-opacity': 0, rx: 2 }, svg);
    const t = cell >= 20 ? txt(svg, x + cell / 2, y + cell / 2 + fs / 3, s.fmt != null ? v.toFixed(s.fmt) : fmtN(v), { class: 'rxf-cell', 'text-anchor': 'middle', 'font-size': fs, fill: lv > 0.6 ? '#fff' : INK, opacity: 0 }) : null;
    ctx.tip(r, `<b>${esc(s.rows[i])}</b> × <b>${esc(s.cols[j])}</b><br>${s.fmt != null ? v.toFixed(s.fmt) : v.toLocaleString()}${s.unit ? ' ' + s.unit : ''}${s.counts ? ` · ${s.counts[i][j]} shared species` : ''}`, n * m <= 64);
    items.push({ d: (i + j) * 45, set: (tt) => { r.setAttribute('fill-opacity', (0.08 + 0.92 * lv) * tt); if (t) t.setAttribute('opacity', tt > 0.5 ? 1 : 0); } });
  }));
  if (ctx.still) items.forEach((it) => it.set(1));
  return { height: H, play: () => Promise.all(items.map((it) => tween(420, it.set, it.d))) };
};

T.strip = (host, s, W, ctx) => {
  const left = 58, right = W - 12, top = 14, ph = 250, base = top + ph, H = base + 44;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const all = s.cats.flatMap((c) => c.vals.concat(c.mark != null ? [c.mark] : []));
  const sy = scale(s.y.min ?? 0, s.y.max ?? Math.max(...all) * 1.08, base, top);
  axisY(svg, sy, left, base, top, s.y.label, { right });
  el('line', { x1: left, x2: right, y1: base, y2: base, class: 'rxf-base' }, svg);
  const bw = (right - left) / s.cats.length, items = [];
  s.cats.forEach((c, k) => {
    const cx = left + bw * (k + 0.5), spread = Math.min(46, bw * 0.28);
    txt(svg, cx, base + 18, c.label, { class: 'rxf-label', 'text-anchor': 'middle' });
    c.vals.forEach((v, i) => {
      const x = cx + (seeded(i + k * 97) - 0.5) * 2 * spread;
      const p = el('circle', { cx: x, cy: top, r: 3.6, fill: c.color, 'fill-opacity': 0, stroke: c.color === '#c9c2b6' ? MUT : 'none', 'stroke-width': 0.8 }, svg);
      ctx.tip(p, `${esc(c.label)}: ${v}`, false);
      items.push({ d: k * 500 + i * 22, dur: 600, set: (t) => { p.setAttribute('cy', top + (sy(v) - top) * t); p.setAttribute('fill-opacity', 0.8 * Math.min(1, t * 2)); } });
    });
    if (s.median) {
      const sv = c.vals.slice().sort((a, b) => a - b), med = sv.length % 2 ? sv[(sv.length - 1) / 2] : (sv[sv.length / 2 - 1] + sv[sv.length / 2]) / 2;
      const ml = el('line', { x1: cx, x2: cx, y1: sy(med), y2: sy(med), stroke: INK, 'stroke-width': 2.6 }, svg);
      const mt = txt(svg, cx + spread + 8, sy(med) + 4, `${s.markLabel ? 'median ' : ''}${f1(med)}`, { class: 'rxf-val', opacity: 0 });
      items.push({ d: k * 500 + 700, dur: 450, set: (t) => { ml.setAttribute('x1', cx - (spread + 4) * t); ml.setAttribute('x2', cx + (spread + 4) * t); mt.setAttribute('opacity', t > 0.8 ? 1 : 0); } });
    }
    if (c.mark != null) {
      const y = sy(c.mark), d = el('path', { d: `M${cx} ${y - 8}l8 8l-8 8l-8 -8z`, fill: s.markColor || ACC, opacity: 0 }, svg);
      const mt = txt(svg, cx - spread - 8, y + 4, `${c.mark}`, { class: 'rxf-val rxf-strong', 'text-anchor': 'end', fill: s.markColor || ACC, opacity: 0 });
      ctx.tip(d, `<b>${esc(s.markLabel)}</b> · ${esc(c.label)}: ${c.mark}`);
      items.push({ d: 1500 + k * 300, dur: 500, set: (t) => { d.setAttribute('opacity', t); d.setAttribute('transform', `translate(${cx} ${y}) scale(${0.4 + 0.6 * t}) translate(${-cx} ${-y})`); mt.setAttribute('opacity', t); } });
    }
  });
  if (s.markLabel) {
    el('path', { d: `M${left + 14} ${top + 4}l5 5l-5 5l-5 -5z`, fill: s.markColor || ACC }, svg); txt(svg, left + 24, top + 13, s.markLabel, { class: 'rxf-tick' });
    el('circle', { cx: left + 14, cy: top + 26, r: 3.6, fill: '#c9c2b6', stroke: MUT, 'stroke-width': 0.8 }, svg); txt(svg, left + 24, top + 30, s.ptsLabel, { class: 'rxf-tick' });
  }
  if (ctx.still) items.forEach((it) => it.set(1));
  return { height: H, play: () => Promise.all(items.map((it) => tween(it.dur, it.set, it.d))) };
};

T.strip1d = (host, s, W, ctx) => {
  const left = 16, right = W - 16, mid = 112, H = 236;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const xs = s.points.map((p) => p.x), lo = Math.floor(Math.min(...xs)) - 0.5, hi = Math.ceil(Math.max(...xs)) + 0.5;
  const sx = scale(lo, hi, left + 10, right - 10);
  axisX(svg, sx, 188, left, right, s.x.label, { top: 40 });
  const med = xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const items = s.points.map((p, i) => {
    const c = el('circle', { cx: sx(med), cy: mid + p.j * 180, r: 6, fill: p.color, stroke: BG, 'stroke-width': 1.5, opacity: 0 }, svg);
    ctx.tip(c, esc(p.tip));
    return { d: i * 25, set: (t) => { c.setAttribute('cx', sx(med) + (sx(p.x) - sx(med)) * t); c.setAttribute('opacity', Math.min(1, t * 3)); } };
  });
  const lowest = s.points.slice().sort((a, b) => a.x - b.x).slice(0, 2);
  const an = txt(svg, sx(lowest[0].x) + 12, 52, s.annot, { class: 'rxf-annot', opacity: 0 });
  const ar = el('path', { d: `M${sx(lowest[0].x) + 10} 56L${sx(lowest[0].x) + 2} ${mid - 14}`, stroke: MUT, fill: 'none', opacity: 0 }, svg);
  let lx = left + 6;
  for (const L of s.legend || []) { el('circle', { cx: lx + 5, cy: 14, r: 5, fill: L.color }, svg); txt(svg, lx + 14, 18, L.label, { class: 'rxf-tick' }); lx += 24 + L.label.length * 6.6; }
  items.push({ d: 1300, set: (t) => { an.setAttribute('opacity', t); ar.setAttribute('opacity', t); } });
  if (ctx.still) items.forEach((it) => it.set(1));
  return { height: H, play: () => Promise.all(items.map((it) => tween(900, it.set, it.d, easeIO))) };
};

T.band = (host, s, W, ctx) => {
  const left = 58, right = W - 12, top = 14, ph = Math.min(300, Math.max(220, W * 0.45)), base = top + ph, legRows = s.legend === true ? s.lines.reduce((acc, l) => { const wd = 30 + l.label.length * 6.2; if (acc.x > 0 && acc.x + wd > W - 70) { acc.r++; acc.x = 0; } acc.x += wd; return acc; }, { r: 1, x: 0 }).r : 0, H = base + 48 + legRows * 15 + (legRows ? 6 : 0);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const X = s.x.vals, sx = scale(X[0], X[X.length - 1], left, right), sy = scale(s.y.min, s.y.max, base, top);
  axisX(svg, sx, base, left, right, s.x.label, { top }); axisY(svg, sy, left, base, top, s.y.label, { right });
  const id = `c${Math.random().toString(36).slice(2, 8)}`;
  const cr = el('rect', { x: left, y: 0, width: 0, height: H }, el('clipPath', { id }, el('defs', {}, svg)));
  const g = el('g', { 'clip-path': `url(#${id})` }, svg);
  for (const b of s.bands) {
    const d = 'M' + X.map((x, i) => `${f1(sx(x))} ${f1(sy(b.hi[i]))}`).join('L') + 'L' + X.map((x, i) => [x, i]).reverse().map(([x, i]) => `${f1(sx(x))} ${f1(sy(b.lo[i]))}`).join('L') + 'Z';
    el('path', { d, fill: b.color, 'fill-opacity': 0.16 }, g);
  }
  for (const l of s.lines) {
    const pts = X.map((x, i) => [x, l.y[i]]).filter((p) => p[1] != null);
    el('path', { d: 'M' + pts.map(([x, y]) => `${f1(sx(x))} ${f1(sy(y))}`).join('L'), fill: 'none', stroke: l.color, 'stroke-width': l.width || 2.2, 'stroke-dasharray': l.dash || null }, g);
    if (s.markers) pts.forEach(([x, y]) => el('circle', { cx: f1(sx(x)), cy: f1(sy(y)), r: 3.6, fill: l.color, stroke: BG, 'stroke-width': 1.2 }, g));
  }
  const vl = (s.vlines || []).map((v, k) => {
    const x = sx(v.x), ln = el('line', { x1: x, x2: x, y1: top, y2: top, stroke: v.color, 'stroke-dasharray': '4 3', 'stroke-width': 1.4 }, svg);
    const lines = wrapText(v.label, W < 520 ? 18 : 30);
    const t = el('text', { x: x + (k ? 6 : -6), y: top + 12, class: 'rxf-annot', 'text-anchor': k ? 'start' : 'end', fill: v.color, opacity: 0 }, svg);
    lines.forEach((ln2, q) => { const ts = el('tspan', { x: x + (k ? 6 : -6), dy: q ? 13 : 0 }, t); ts.textContent = ln2; });
    return { d: 1500 + k * 400, set: (tt) => { ln.setAttribute('y2', top + (base - top) * tt); t.setAttribute('opacity', tt > 0.6 ? 1 : 0); } };
  });
  // legend (opt-in: s.legend === true lists the lines under the plot)
  let yy = base + 62; const lg = el('g', {}, svg);
  if (s.legend === true) { let lx2 = left; s.lines.forEach((l) => { const wd = 30 + l.label.length * 6.2; if (lx2 > left && lx2 + wd > right) { lx2 = left; yy += 15; } el('line', { x1: lx2, x2: lx2 + 14, y1: yy - 4, y2: yy - 4, stroke: l.color, 'stroke-width': 2.4, 'stroke-dasharray': l.dash || null }, lg); txt(lg, lx2 + 18, yy, l.label, { class: 'rxf-tick' }); lx2 += wd; }); }
  // hover crosshair
  const cross = el('line', { y1: top, y2: base, stroke: MUT, 'stroke-width': 1, opacity: 0 }, svg);
  const hit = el('rect', { x: left, y: top, width: right - left, height: base - top, fill: 'transparent' }, svg);
  const tipBox = ctx.tipEl;
  hit.addEventListener('pointermove', (ev) => {
    const b = svg.getBoundingClientRect(), px = (ev.clientX - b.left) * (W / b.width);
    let i = 0, bd = 1e9; X.forEach((x, k) => { const dd = Math.abs(sx(x) - px); if (dd < bd) { bd = dd; i = k; } });
    cross.setAttribute('x1', sx(X[i])); cross.setAttribute('x2', sx(X[i])); cross.setAttribute('opacity', 0.6);
    const dg = s.yDigits ?? 3, xu = s.xUnit ?? ' K', xp = s.xPrefix ?? '';
    tipBox.innerHTML = `<b>${xp}${X[i]}${xu}</b><br>` + s.lines.filter((l) => l.y[i] != null).map((l) => `${esc(l.label)}: ${l.y[i].toFixed(dg)}`).join('<br>') + s.bands.map((b2) => `<br>band: ${b2.lo[i].toFixed(3)}–${b2.hi[i].toFixed(3)}`).join('');
    tipBox.hidden = false; tipBox.style.left = `${(sx(X[i]) / W) * b.width}px`; tipBox.style.top = `${(top / H) * b.height + 20}px`;
  });
  hit.addEventListener('pointerleave', () => { cross.setAttribute('opacity', 0); tipBox.hidden = true; });
  if (ctx.still) { cr.setAttribute('width', right - left); vl.forEach((v) => v.set(1)); }
  return { height: H, play: () => Promise.all([tween(1400, (t) => cr.setAttribute('width', (right - left) * t), 0, easeIO), ...vl.map((v) => tween(500, v.set, v.d))]) };
};

T.dots = (host, s, W, ctx) => {
  const rows = s.groups.flatMap((g) => [{ head: g.label }].concat(g.items));
  const rowH = 22, top = 8, labW = Math.min(250, W * 0.46), na = labW + 30, x0 = na + 24, x1 = W - 14;
  const n = rows.length, H = top + n * rowH + 48 + 40;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const sc = scale(s.x.min, s.x.max, x0, x1, 'log');
  const yb = top + n * rowH + 4;
  axisX(svg, sc, yb, x0, x1, s.x.label, { top });
  txt(svg, na, yb + 15, 'size not', { class: 'rxf-tick', 'text-anchor': 'middle' }); txt(svg, na, yb + 27, 'shared', { class: 'rxf-tick', 'text-anchor': 'middle' });
  const shape = (kind, x, y, col, r) => kind === 'square' ? el('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r, fill: col, rx: 1 }, svg)
    : kind === 'diamond' ? el('path', { d: `M${x} ${y - r * 1.3}l${r * 1.3} ${r * 1.3}l${-r * 1.3} ${r * 1.3}l${-r * 1.3} ${-r * 1.3}z`, fill: col }, svg)
      : el('circle', { cx: x, cy: y, r, fill: col }, svg);
  const items = [];
  rows.forEach((r, i) => {
    const y = top + i * rowH + rowH / 2;
    if (r.head) { txt(svg, 4, y + 5, r.head, { class: 'rxf-label', 'font-weight': 600 }); el('line', { x1: 4, x2: x1, y1: y + 9, y2: y + 9, stroke: RULE }, svg); return; }
    const lab = r.label.length > labW / 6.6 ? r.label.slice(0, Math.floor(labW / 6.6) - 1) + '…' : r.label;
    txt(svg, labW, y + 4, lab, { class: 'rxf-cat', 'text-anchor': 'end', 'font-size': 12.5 });
    const xe = r.x == null ? na : sc(r.x);
    const g = el('g', { opacity: 0 }, svg);
    const m = r.x == null ? el('circle', { cx: xe, cy: y, r: 5, fill: 'none', stroke: r.color, 'stroke-width': 1.8 }, g) : (() => { const q = shape(r.shape, 0, 0, r.color, 5.5); g.appendChild(q); return q; })();
    if (r.x != null) m.setAttribute('transform', `translate(${xe} ${y})`);
    const v = r.x != null ? txt(g, xe + 10, y + 4, fmtN(r.x), { class: 'rxf-val' }) : null;
    ctx.tip(m, esc(r.tip));
    items.push({ d: i * 60, set: (t) => { g.setAttribute('opacity', Math.min(1, t * 2)); if (r.x != null) m.setAttribute('transform', `translate(${x0 + (xe - x0) * t} ${y})`); if (v) v.setAttribute('x', x0 + (xe - x0) * t + 10); } });
  });
  let lx = 4, ly = H - 26;
  for (const L of s.legend || []) { shape(L.shape, lx + 5, ly - 4, MUT, 4.5); lx += 16; txt(svg, lx, ly, L.label, { class: 'rxf-tick' }); lx += L.label.length * 6.4 + 12; }
  lx = 4; ly = H - 8;
  const short = { 'open licence': 'open', 'gated: no licence file': 'gated', 'licence of the record not readable here': 'licence unreadable here', 'not redistributable': 'closed' };
  for (const T2 of s.tiers || []) { el('rect', { x: lx, y: ly - 9, width: 10, height: 10, fill: T2.color, rx: 2 }, svg); lx += 14; const l2 = short[T2.label] || T2.label; txt(svg, lx, ly, l2, { class: 'rxf-tick' }); lx += l2.length * 6.4 + 12; }
  if (ctx.still) items.forEach((it) => it.set(1));
  return { height: H, play: () => Promise.all(items.map((it) => tween(800, it.set, it.d, easeIO))) };
};

T.box = (host, s, W, ctx) => {
  const left = 52, right = W - 8, top = 14, ph = 260, base = top + ph, H = base + 50;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const sy = scale(s.y.min, s.y.max, base, top);
  axisY(svg, sy, left, base, top, s.y.label, { right });
  const nb = s.groups.reduce((t, g) => t + g.boxes.length, 0) + s.groups.length - 1, bw = (right - left) / nb;
  let k = 0; const items = [];
  s.groups.forEach((g, gi) => {
    const k0 = k;
    g.boxes.forEach((b, i) => {
      const cx = left + bw * (k + 0.5), w = Math.max(3, bw * 0.62);
      const wh = el('line', { x1: cx, x2: cx, y1: sy(b.med), y2: sy(b.med), stroke: g.color }, svg);
      const bx = el('rect', { x: cx - w / 2, width: w, y: sy(b.med), height: 0, fill: g.color, 'fill-opacity': 0.3, stroke: g.color }, svg);
      el('line', { x1: cx - w / 2, x2: cx + w / 2, y1: sy(b.med), y2: sy(b.med), stroke: g.color, 'stroke-width': 2 }, svg);
      ctx.tip(bx, `${esc(g.label.split(' · ')[0])} pair ${i + 1}: n = ${b.n} conditions<br>median ${b.med}%, IQR ${b.q1}–${b.q3}%<br>full range ${b.range} points`, false);
      items.push({ d: k * 40, set: (t) => { const q3 = sy(b.med) + (sy(b.q3) - sy(b.med)) * t, q1 = sy(b.med) + (sy(b.q1) - sy(b.med)) * t; bx.setAttribute('y', q3); bx.setAttribute('height', q1 - q3); wh.setAttribute('y1', sy(b.med) + (sy(b.hi) - sy(b.med)) * t); wh.setAttribute('y2', sy(b.med) + (sy(b.lo) - sy(b.med)) * t); } });
      k++;
    });
    txt(svg, left + bw * ((k0 + k) / 2), base + 18, g.label, { class: 'rxf-label', 'text-anchor': 'middle', fill: g.color });
    k++;
  });
  if (ctx.still) items.forEach((it) => it.set(1));
  return { height: H, play: () => Promise.all(items.map((it) => tween(600, it.set, it.d))) };
};

T.flow = (host, s, W, ctx) => {
  const n = s.sources.length, rowH = 21, top = 10, H = top + n * rowH + 12;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': s.title }, host);
  const labW = Math.min(230, W * 0.44), xr = W - Math.min(150, W * 0.3), x0 = labW + 8;
  const tierN = Object.fromEntries(s.tiers.map((t) => [t.key, s.sources.filter((x) => x.tier === t.key).length]));
  const gap = 18, unit = (H - top - 12 - gap * (s.tiers.length - 1)) / n;
  let ty = top; const tierY = {}, fill = {};
  for (const t of s.tiers) { tierY[t.key] = ty; fill[t.key] = 0; const hgt = tierN[t.key] * unit; el('rect', { x: xr, y: ty, width: 10, height: hgt, fill: t.color, rx: 2 }, svg); const lines = wrapText(t.label, 16); lines.forEach((l, q) => txt(svg, xr + 16, ty + hgt / 2 + 4 + (q - (lines.length - 1) / 2) * 13, l, { class: 'rxf-label', fill: t.color })); ty += hgt + gap; }
  const items = [];
  s.sources.forEach((src, i) => {
    const t = s.tiers.find((x) => x.key === src.tier), y0 = top + i * rowH + rowH / 2, y1 = tierY[src.tier] + (fill[src.tier] + 0.5) * unit; fill[src.tier]++;
    txt(svg, labW, y0 + 4, src.label, { class: 'rxf-cat', 'text-anchor': 'end' });
    const d = `M${x0} ${y0}C${(x0 + xr) / 2} ${y0} ${(x0 + xr) / 2} ${y1} ${xr} ${y1}`;
    const p = el('path', { d, fill: 'none', stroke: t.color, 'stroke-width': Math.max(3, unit - 2), 'stroke-opacity': 0.35 }, svg);
    const L = 600; p.setAttribute('stroke-dasharray', `${L} ${L}`); p.setAttribute('stroke-dashoffset', L);
    p.addEventListener('pointerenter', () => p.setAttribute('stroke-opacity', 0.75)); p.addEventListener('pointerleave', () => p.setAttribute('stroke-opacity', 0.35));
    ctx.tip(p, `<b>${esc(src.label)}</b> → ${esc(t.label)}`);
    const order = s.tiers.findIndex((x) => x.key === src.tier);
    items.push({ d: order * 500 + i * 35, set: (tt) => { const len = p.getTotalLength ? p.getTotalLength() : L; p.setAttribute('stroke-dasharray', `${len} ${len}`); p.setAttribute('stroke-dashoffset', len * (1 - tt)); } });
  });
  if (ctx.still) items.forEach((it) => it.set(1));
  return { height: H, play: () => Promise.all(items.map((it) => tween(900, it.set, it.d, easeIO))) };
};

// reaction panels: InteractiveRxn's renderer, arrows drawn one by one, then the products
let MR = null;
async function mechRender() {
  if (!MR) { MR = await import(new URL('irxn/mech-render.js', BASE).href); await MR.loadOctet(new URL('irxn/octet.js', BASE).href); }
  return MR;
}
T.rxn = (host, s, W, ctx) => {
  const ci = ctx.state.case || 0, c = s.cases[ci];
  const wrap = h('div', { class: 'rxf-rxn' }); host.appendChild(wrap);
  const panels = [[s.labels ? s.labels[0] : 'gold map', c.gold, c.goldN], [s.labels ? s.labels[1] : `${c.tool}’s map`, c.wrong, c.wrongN]];
  const holders = panels.map(([lab, , nb], k) => {
    const d = h('div', { class: 'rxf-rxn-panel' + (k ? ' is-wrong' : '') }, `<p class="rxf-rxn-head"><span>${esc(lab)}</span><span class="mono">${nb} bond change${nb === 1 ? '' : 's'}</span></p><div class="rxf-rxn-svg" aria-live="polite"></div>`);
    wrap.appendChild(d); return d.querySelector('.rxf-rxn-svg');
  });
  const playFns = [];
  const ready = mechRender().then((R) => {
    panels.forEach(([lab, f], k) => {
      const box = holders[k], avail = Math.max(260, box.clientWidth || W / 2);
      const lp = R.sourceAtoms(f.arrows);
      const A = R.drawSide(f.reactants, { lpAtoms: lp, maps: s.maps !== false }), B = R.drawSide(f.products, { maps: s.maps !== false });
      const geo = R.arrowGeometry(f.arrows, A, f.reactants);
      const arrows = R.drawArrows(geo, A);
      const gap = 70, pad = 20, ex = 0.9 * A.scale;
      const rW = A.bbox[2] - A.bbox[0], rH = A.bbox[3] - A.bbox[1], pW = B.bbox[2] - B.bbox[0], pH = B.bbox[3] - B.bbox[1];
      const HH = Math.max(rH + 2 * ex, pH) + 2 * pad, WW = rW + 2 * ex + gap + pW + 2 * pad;
      const rx = pad + ex - A.bbox[0], ry = HH / 2 - (A.bbox[1] + A.bbox[3]) / 2, px = pad + 2 * ex + rW + gap - B.bbox[0], py = HH / 2 - (B.bbox[1] + B.bbox[3]) / 2;
      const ax0 = pad + 2 * ex + rW + 12, ax1 = ax0 + gap - 24, ay = HH / 2;
      const zoom = Math.min(2.2, avail / WW);
      box.innerHTML = `<svg xmlns="${NS}" viewBox="0 0 ${Math.ceil(WW)} ${Math.ceil(HH)}" width="${Math.ceil(WW * zoom)}" height="${Math.ceil(HH * zoom)}" role="img" aria-label="${esc(c.title)}: ${esc(lab)}, ${f.arrows.length} curved arrows"><g transform="translate(${f1(rx)},${f1(ry)})">${A.svg}<g class="rxf-arrows">${arrows}</g></g><g class="rxf-rarrow"><line x1="${ax0}" y1="${ay}" x2="${ax1 - 8}" y2="${ay}" stroke="#111" stroke-width="1.6"/><path d="M${ax1} ${ay}l-11 -4.5v9z" fill="#111"/></g><g class="rxf-prod" transform="translate(${f1(px)},${f1(py)})">${B.svg}</g></svg>`;
      const svg = box.querySelector('svg'), prod = svg.querySelector('.rxf-prod'), arr = svg.querySelector('.rxf-rarrow');
      const parts = [...svg.querySelectorAll('.rxf-arrows > *')];
      const still = () => { parts.forEach((p) => { p.style.opacity = 1; p.style.strokeDashoffset = 0; }); prod.style.opacity = 1; arr.style.opacity = 1; };
      if (ctx.still) { still(); return; }
      parts.forEach((p) => { p.style.opacity = 0; }); prod.style.opacity = 0; arr.style.opacity = 0;
      playFns.push(async () => {
        await wait(k * 350);
        // shafts are paths without the head class; heads fade in with their shaft
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          if (p.getAttribute('fill') !== 'none') { await tween(420, (t) => { p.style.opacity = t; }, 60); continue; }
          const L = p.getTotalLength ? p.getTotalLength() : 100;
          p.style.strokeDasharray = `${L} ${L}`; p.style.strokeDashoffset = L; p.style.opacity = 1;
          await tween(520, (t) => { p.style.strokeDashoffset = L * (1 - t); }, 120, easeIO);
          p.style.strokeDasharray = '';
        }
        await tween(300, (t) => { arr.style.opacity = t; });
        await tween(600, (t) => { prod.style.opacity = t; });
      });
    });
  });
  return { height: null, play: async () => { await ready; await Promise.all(playFns.map((f) => f())); }, ready };
};

// ------------------------------------------------------------------ data tables (text fallback)
function table(s) {
  const T2 = (head, rows) => `<table><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  switch (s.type) {
    case 'dumbbell': return s.facets.map((f) => `<p>${esc(f.label)}</p>` + T2(['', s.a, s.b].concat(s.ref ? [s.ref] : []), s.rows.filter((r) => r.vals[f.key]).map((r) => [r.label, r.vals[f.key].a + '%', r.vals[f.key].b + '%'].concat(s.ref ? [r.vals[f.key].ref + '%'] : [])))).join('');
    case 'bars': return T2([''].concat(s.series.map((x) => x.label)), s.cats.map((c, i) => [c + (s.catNote ? ` (${s.catNote[i]})` : '')].concat(s.series.map((x) => (x.tips ? x.tips[i] : fmtN(x.vals[i]))))));
    case 'slope': return s.groups.map((g) => `<p>${esc(g.label)} — pooled ${g.pooled.disagree}% → ${g.pooled.agree}%</p>` + T2(['pair', s.aLabel, s.bLabel, 'agree on'], g.lines.map((l) => [l.label, l.a + '%', l.b + '%', l.agree + '%']))).join('');
    case 'scatter': if (s.views) return s.viewTable ? T2(s.viewTable[0], s.viewTable.slice(1)) : ''; return s.small ? `<p>${s.points.length.toLocaleString()} points drawn (${esc(s.note || '')}).</p>` : T2(['', s.x.label, s.y.label], s.points.map((p) => [p.label || '', p.x, p.y]));
    case 'hist': return T2(['bin'].concat(s.series.map((x) => x.label)), s.series[0].counts.map((_, i) => [`${fmtN(s.edges[i])} – ${fmtN(s.edges[i + 1])}`].concat(s.series.map((x) => x.counts[i])))) + (s.callout ? `<p>${s.callout.map(esc).join(' · ')}</p>` : '');
    case 'heatmap': return T2([''].concat(s.cols), s.rows.map((r, i) => [r].concat(s.values[i].map((v) => (v == null ? '–' : s.fmt != null ? v.toFixed(s.fmt) : v)))));
    case 'strip': return T2([''].concat(s.cats.map((c) => c.label)), [['values'].concat(s.cats.map((c) => c.vals.join(', ')))].concat(s.cats.some((c) => c.mark != null) ? [[s.markLabel].concat(s.cats.map((c) => c.mark))] : []));
    case 'strip1d': return T2(['record', 'log10 k'], s.points.map((p) => [p.tip, p.x]));
    case 'band': return T2([s.x.label].concat(s.lines.map((l) => l.label)), s.x.vals.map((x, i) => [x].concat(s.lines.map((l) => l.y[i])))) + (s.vlines || []).map((v) => `<p>${esc(v.label)}</p>`).join('');
    case 'dots': return T2(['property', 'source', 'records', 'kind / tier'], s.groups.flatMap((g) => g.items.map((x) => [g.label, x.label, x.x == null ? 'not shared' : x.x.toLocaleString('en-US'), x.tip.split(' · ').slice(1).join(' · ')])));
    case 'box': return s.groups.map((g) => `<p>${esc(g.label)}</p>` + T2(['pair', 'n', 'median', 'IQR', 'range'], g.boxes.map((b, i) => [i + 1, b.n, b.med, `${b.q1}–${b.q3}`, b.range]))).join('');
    case 'flow': return T2(['source', 'tier'], s.sources.map((x) => [x.label, s.tiers.find((t) => t.key === x.tier).label]));
    case 'rxn': return T2(['reaction', 'map', 'bond changes', 'curved arrows'], s.cases.flatMap((c) => [[c.title, (s.labels || ['gold'])[0], c.goldN, c.gold.arrows.length], [c.title, s.labels ? s.labels[1] : c.tool, c.wrongN, c.wrong.arrows.length]]));
    case 'panels': return s.panels.map((p) => `<p><b>${esc(p.title || '')}</b></p>` + table(p)).join('');
    default: return '';
  }
}

// ------------------------------------------------------------------ controls per type
function controls(s, state, redraw) {
  const c = [];
  if (s.type === 'dumbbell' && s.facets.length > 1) c.push({ key: 'facet', opts: s.facets.map((f) => [f.key, f.label]) });
  if (s.type === 'slope') c.push({ key: 'group', opts: [['all', 'both']].concat(s.groups.map((g) => [g.key, g.label])) });
  if (s.type === 'rxn' && s.cases.length > 1) c.push({ key: 'case', opts: s.cases.map((x, i) => [i, x.title]) });
  if (s.type === 'scatter' && s.viewAxes) s.viewAxes.forEach((a) => c.push({ key: a.key, opts: a.opts }));
  return c.map((cc) => {
    const seg = h('div', { class: 'rxf-seg', role: 'group' });
    for (const [v, lab] of cc.opts) {
      const b = h('button', { type: 'button', 'aria-pressed': String((state[cc.key] ?? cc.opts[0][0]) == v) }); b.textContent = lab;
      b.onclick = () => { state[cc.key] = v; [...seg.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b))); redraw(true); };
      seg.appendChild(b);
    }
    return seg;
  });
}

// ------------------------------------------------------------------ mount
// Layout pass after every draw: nudge SVG labels that land on each other, then grow the viewBox so
// nothing is drawn outside it (long category labels, annotations near the edge).
function declutter(svg) {
  if (!svg || svg.classList.contains('rxf-rxn-svg') || !svg.isConnected || !svg.clientWidth) return;
  const vb = svg.viewBox && svg.viewBox.baseVal;
  const k = vb && vb.width ? vb.width / svg.getBoundingClientRect().width : 1;
  const sr = svg.getBoundingClientRect();
  const box = (t) => { const r = t.getBoundingClientRect(); return { l: (r.left - sr.left) * k, t: (r.top - sr.top) * k, r: (r.right - sr.left) * k, b: (r.bottom - sr.top) * k }; };
  const hit = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2.5;  // line boxes include ascent/descent padding, so wrapped lines 13 units apart touch without clashing
  const texts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim() && getComputedStyle(t).display !== 'none' && +getComputedStyle(t).opacity !== 0 && t.getBoundingClientRect().width > 0);
  const rotated = (t) => /rotate/.test((t.getAttribute('transform') || '') + (t.parentNode.getAttribute && t.parentNode.getAttribute('transform') || ''));
  const movable = (t) => !rotated(t) && !t.closest('.rxf-cell') && !t.classList.contains('rxf-n')
    && (t.classList.contains('rxf-tick') || t.classList.contains('rxf-cat') || t.classList.contains('rxf-label') || t.classList.contains('rxf-annot') || t.classList.contains('rxf-callout') || t.classList.contains('rxf-val') || !t.getAttribute('class'));
  const kept = texts.filter((t) => !movable(t) && !rotated(t)).map((t) => ({ t, b: box(t) }));
  for (const t of texts.filter(movable)) {
    let b = box(t);
    const clash = () => kept.find((o) => hit(b, o.b));
    let c = clash();
    if (c) {
      const tick = t.classList.contains('rxf-tick') || t.classList.contains('rxf-cat');
      const dy = (b.b - b.t) + 1.5;
      const tries = tick ? [dy, 2 * dy] : [(c.b.b - b.t) + 1, -(b.b - c.b.t) - 1, dy * 1.5, -dy * 1.5, dy * 2.5, -dy * 2.5];
      const base = t.getAttribute('transform') || '';
      for (const off of tries) {
        t.setAttribute('transform', `translate(0 ${off.toFixed(1)}) ${base}`.trim());
        b = box(t); c = clash();
        if (!c) break;
      }
      if (c) { t.setAttribute('transform', base); b = box(t); if (tick || t.classList.contains('rxf-val')) { t.style.display = 'none'; continue; } }  // last resort: the value is still in the tooltip and the data table
    }
    kept.push({ t, b });
  }
  if (!vb || !vb.width) return;
  let l = vb.x, tp = vb.y, r = vb.x + vb.width, bt = vb.y + vb.height;
  for (const t of texts) { if (t.style.display === 'none') continue; const b = box(t); l = Math.min(l, vb.x + b.l - 3); tp = Math.min(tp, vb.y + b.t - 3); r = Math.max(r, vb.x + b.r + 3); bt = Math.max(bt, vb.y + b.b + 3); }
  if (l < vb.x - 0.5 || tp < vb.y - 0.5 || r > vb.x + vb.width + 0.5 || bt > vb.y + vb.height + 0.5) {
    svg.setAttribute('viewBox', `${l.toFixed(1)} ${tp.toFixed(1)} ${(r - l).toFixed(1)} ${(bt - tp).toFixed(1)}`);
    const hAttr = svg.getAttribute('height'); if (hAttr && !/%/.test(hAttr)) svg.setAttribute('height', ((+hAttr) * (bt - tp) / vb.height).toFixed(1));
  }
}

async function mount(fig) {
  const url = new URL(fig.dataset.rxfig, document.baseURI).href;
  let spec;
  try { spec = await (await fetch(url)).json(); } catch (e) { console.warn('rxfig: could not load', url, e); return; }
  fig.classList.add('rxf-live');
  const cap = fig.querySelector('figcaption');
  const head = h('div', { class: 'rxf-head' });
  const title = h('p', { class: 'rxf-title' }); title.textContent = spec.title || (spec.panels ? '' : '');
  const bar = h('div', { class: 'rxf-bar' });
  const replay = h('button', { type: 'button', class: 'rxf-replay', 'aria-label': 'Replay the animation' }, '↻ replay');
  head.append(title, bar); fig.insertBefore(head, fig.firstChild);
  const body = h('div', { class: 'rxf-body' }); head.after(body);
  const panelSpecs = spec.type === 'panels' ? spec.panels : [spec];
  if (spec.type === 'panels') body.classList.add('rxf-grid', `rxf-n${spec.panels.length}`);
  const state = {};
  const hosts = panelSpecs.map((ps) => { const d = h('div', { class: 'rxf-panel' }); if (spec.type === 'panels') { const t = h('p', { class: 'rxf-ptitle' }); t.textContent = ps.title || ''; d.appendChild(t); } const s2 = h('div', { class: 'rxf-svg' }); d.appendChild(s2); body.appendChild(d); return s2; });
  const tipEl = h('div', { class: 'rxf-tip' }); tipEl.hidden = true; body.style.position = 'relative'; body.appendChild(tipEl);
  const mkTip = tipper(body);
  let played = false, current = [];
  const draw = (animate) => {
    current = panelSpecs.map((ps, i) => {
      const host = hosts[i]; host.innerHTML = '';
      const W = Math.max(280, Math.round(host.clientWidth || fig.clientWidth || 640));
      return T[ps.type] ? T[ps.type](host, ps, W, { still: !animate, state, tip: mkTip, tipEl }) : null;
    }).filter(Boolean);
    const tidy = () => hosts.forEach((hh) => hh.querySelectorAll('svg').forEach(declutter));
    if (!animate) tidy(); else setTimeout(tidy, 2600);
  };
  const ctrls = controls(spec, state, (anim) => { draw(anim); if (anim) current.forEach((c) => c.play()); });
  ctrls.forEach((c) => bar.appendChild(c));
  if (!reduced()) bar.appendChild(replay);
  if (spec.app && config.appBase) { const a = h('a', { class: 'rxf-app', href: config.appBase + spec.app, target: '_blank', rel: 'noopener' }, 'open in InteractiveRxn ↗'); bar.appendChild(a); }
  replay.onclick = () => { draw(true); current.forEach((c) => c.play()); };
  if (spec.stage) { const st = h('p', { class: 'rxf-stage' }); st.textContent = spec.stage; body.after(st); }
  const det = h('details', { class: 'rxf-data' }, `<summary>Data behind this figure</summary>${table(spec)}<p class="rxf-src"><a href="${esc(fig.dataset.rxfig)}">${esc(fig.dataset.rxfig.split('/').pop())}</a></p>`);
  fig.appendChild(det);
  draw(false);
  const io = new IntersectionObserver((ents) => {
    for (const e of ents) if (e.isIntersecting && !played) { played = true; io.disconnect(); if (!reduced()) { draw(true); current.forEach((c) => c.play()); } }
  }, { threshold: 0.35 });
  io.observe(body);
  let lastW = fig.clientWidth, rt;
  new ResizeObserver(() => { if (Math.abs(fig.clientWidth - lastW) < 8) return; lastW = fig.clientWidth; clearTimeout(rt); rt = setTimeout(() => draw(false), 150); }).observe(fig);
}

export function init(root = document) { root.querySelectorAll('figure.rxf[data-rxfig]').forEach((f) => { if (!f.dataset.rxfigDone) { f.dataset.rxfigDone = '1'; mount(f); } }); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init()); else init();
