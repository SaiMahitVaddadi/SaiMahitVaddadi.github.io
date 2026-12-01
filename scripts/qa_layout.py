#!/usr/bin/env python3
"""Visual layout QA for a built target: overlaps, cut-offs and overflow, at several widths.

    python scripts/qa_layout.py dist/prod [--widths 1440,1280,768,390] [--shots DIR] [--only /blog/]

For every HTML page in the target (redirect stubs skipped), with reduced motion on so figures and
reveals are in their final state, it reports:
  overflow-x      the page scrolls sideways
  offscreen       a visible element sticks out past the viewport edge (outside any scroll box)
  clipped-text    text cut by overflow:hidden / text-overflow on a box that is not meant to scroll
  text-overlap    two different pieces of text drawn on top of each other (line boxes intersect)
  svg-text-out    an SVG <text> drawn outside its <svg>
  svg-text-overlap  two SVG labels overlapping inside one figure
  img-broken      an image that failed to load or renders at 0 px
Writes <target>/qa.json and, with --shots, full-page PNGs. Exit code 1 if anything is found.
"""
from __future__ import annotations

import argparse
import asyncio
import functools
import http.server
import json
import threading
from pathlib import Path

from playwright.async_api import async_playwright

JS = r"""
() => {
  const out = [], W = innerWidth, D = document.documentElement;
  const vis = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
      if (e.tagName === 'DETAILS' && !e.open && !(el.closest('summary') && el.closest('details') === e)) return false;
      const r = e.getBoundingClientRect();
      if ((s.clip && s.clip !== 'auto') || (s.position === 'absolute' && s.overflow === 'hidden' && (r.width <= 2 || r.height <= 2))) return false;  // visually-hidden text
      if (e.classList && (e.classList.contains('w-prev') || e.classList.contains('sr-only') || e.classList.contains('visually-hidden'))) return false; } return true; };
  const desc = (el) => { if (!el || el.nodeType !== 1) return '?'; let s = el.tagName.toLowerCase();
      if (el.id) s += '#' + el.id; else if (el.classList.length) s += '.' + [...el.classList].slice(0, 2).join('.');
      const t = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60); return t ? `${s} "${t}"` : s; };
  const inScroller = (el) => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e); if (/(auto|scroll)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) return true; } return false; };
  if (D.scrollWidth > W + 1) out.push({kind: 'overflow-x', what: `page ${D.scrollWidth}px wide at ${W}px`});
  // offscreen
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    if (el.classList.contains('skip')) continue;
    if ((r.right > W + 2 || r.left < -2) && vis(el) && !inScroller(el)) {
      const p = el.parentElement && el.parentElement.getBoundingClientRect();
      if (p && (p.right > W + 2 || p.left < -2)) continue;  // report the outermost only
      if (getComputedStyle(el).position === 'fixed' && r.left >= -2) continue;
      out.push({kind: 'offscreen', what: desc(el), detail: `left ${r.left|0} right ${r.right|0} / ${W}`});
    }
  }
  // clipped text
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('svg')) continue;
    const s = getComputedStyle(el);
    const hid = (v) => v === 'hidden' || v === 'clip';
    if (!(hid(s.overflowX) || hid(s.overflowY) || s.textOverflow === 'ellipsis')) continue;
    if (!vis(el) || !(el.textContent || '').trim()) continue;
    if (el.classList.contains('skip') || el.closest('.sr-only,.visually-hidden')) continue;
    const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
    if ((el.scrollWidth > el.clientWidth + 2 && (hid(s.overflowX) || s.textOverflow === 'ellipsis')) || (hid(s.overflowY) && el.scrollHeight > el.clientHeight + 2 && s.webkitLineClamp === 'none'))
      out.push({kind: 'clipped-text', what: desc(el), detail: `scroll ${el.scrollWidth}x${el.scrollHeight} > box ${el.clientWidth}x${el.clientHeight}`});
  }
  // text line boxes, cut to what scroll / overflow boxes actually show (rows scrolled out of a table box are not on screen)
  const clipTo = (el, r) => { let l = r.left, t = r.top, rt = r.right, b = r.bottom;
    for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue; const c = e.getBoundingClientRect();
      if (s.overflowX !== 'visible') { l = Math.max(l, c.left); rt = Math.min(rt, c.right); }
      if (s.overflowY !== 'visible') { t = Math.max(t, c.top); b = Math.min(b, c.bottom); }
      if (rt - l <= 1 || b - t <= 1) return null; }
    return {left: l, top: t, right: rt, bottom: b, width: rt - l, height: b - t}; };
  const boxes = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n, id = 0;
  while ((n = tw.nextNode())) {
    if (!n.data.trim()) continue; const el = n.parentElement; if (!el || !vis(el)) continue;
    if (el.closest('script,style,noscript,.skip,[aria-hidden="true"] title')) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const r0 of rg.getClientRects()) { const r = clipTo(el, r0); if (r && r.width > 1 && r.height > 1) boxes.push({id, el, r, svg: !!el.closest('svg')}); }
    id++;
  }
  const seen = new Set();
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j]; if (a.id === b.id) continue;
    const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (ix <= 1 || iy <= 1) continue;
    const small = Math.min(a.r.width * a.r.height, b.r.width * b.r.height);
    if (ix * iy < 0.2 * small) continue;
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    if (a.el.textContent.trim() === b.el.textContent.trim() && Math.abs(a.r.left - b.r.left) < 2 && Math.abs(a.r.top - b.r.top) < 2) continue;  // same label drawn twice in place
    const rot = (e) => { const t = e.closest('[transform]'); return !!(t && /rotate/.test(t.getAttribute('transform'))); };
    if (rot(a.el) || rot(b.el)) continue;  // rotated labels: their boxes overlap, the glyphs don't
    const key = a.id + ':' + b.id; if (seen.has(key)) continue; seen.add(key);
    const kind = a.svg && b.svg && a.el.closest('svg') === b.el.closest('svg') ? 'svg-text-overlap' : 'text-overlap';
    out.push({kind, what: `${desc(a.el)} × ${desc(b.el)}`, detail: `at ${a.r.left|0},${(a.r.top + scrollY)|0}`});
  }
  // svg text outside its svg
  for (const t of document.querySelectorAll('svg text')) {
    if (!vis(t) || !t.textContent.trim()) continue; const s = t.ownerSVGElement; if (!s) continue;
    if (/drag to pan/i.test(s.getAttribute('aria-label') || '')) continue;  // pan/zoom canvas: content past the edge is reached by dragging
    const a = t.getBoundingClientRect(), b = s.getBoundingClientRect(); if (a.width < 1) continue;
    if (a.left < b.left - 2 || a.right > b.right + 2 || a.top < b.top - 2 || a.bottom > b.bottom + 2)
      out.push({kind: 'svg-text-out', what: desc(t), detail: `text ${a.left|0}-${a.right|0} svg ${b.left|0}-${b.right|0}`});
  }
  for (const im of document.images) { if (!vis(im)) continue; const r = im.getBoundingClientRect();
    if ((im.complete && im.naturalWidth === 0) || r.width < 1) out.push({kind: 'img-broken', what: desc(im) + ' ' + im.getAttribute('src')}); }
  return out;
}
"""


def serve(root: Path) -> int:
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(root)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s.server_address[1]


def pages(root: Path, only: str | None):
    for p in sorted(root.rglob("index.html")):
        head = p.read_text(errors="ignore")[:600]
        if 'http-equiv="refresh"' in head:
            continue
        route = "/" + str(p.parent.relative_to(root)).replace(".", "").lstrip("/")
        route = route if route.endswith("/") else route + "/"
        if only and not route.startswith(only):
            continue
        yield route, p
    for p in sorted(root.glob("interactiverxn/*.html")):
        if only and not ("/interactiverxn/").startswith(only[:15]):
            continue
        yield "/interactiverxn/" + p.name, p


async def run(root: Path, widths, shots: Path | None, only):
    port = serve(root)
    report = {}
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for w in widths:
            ctx = await b.new_context(viewport={"width": w, "height": 900}, reduced_motion="reduce")
            pg = await ctx.new_page()
            for route, path in pages(root, only):
                url = f"http://127.0.0.1:{port}" + (route if route.endswith(".html") else route + "index.html")
                try:
                    await pg.goto(url, wait_until="networkidle", timeout=45000)
                except Exception:
                    await pg.goto(url, timeout=45000)
                for y in range(0, 30000, 700):  # trigger lazy figures
                    if not await pg.evaluate(f"(window.scrollTo(0,{y}), {y} < document.body.scrollHeight)"):
                        break
                    await pg.wait_for_timeout(60)
                await pg.evaluate("window.scrollTo(0,0)")
                await pg.wait_for_timeout(500)
                found = await pg.evaluate(JS)
                report.setdefault(route, {})[str(w)] = found
                if shots:
                    d = shots / str(w)
                    d.mkdir(parents=True, exist_ok=True)
                    name = (route.strip("/").replace("/", "_") or "home")
                    await pg.screenshot(path=str(d / f"{name}.png"), full_page=True)
            await ctx.close()
        await b.close()
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("target", type=Path)
    ap.add_argument("--widths", default="1440,1280,768,390")
    ap.add_argument("--shots", type=Path)
    ap.add_argument("--only")
    a = ap.parse_args()
    rep = asyncio.run(run(a.target, [int(x) for x in a.widths.split(",")], a.shots, a.only))
    (a.target / "qa.json").write_text(json.dumps(rep, indent=1))
    from collections import Counter
    c = Counter(f["kind"] for r in rep.values() for fs in r.values() for f in fs)
    total = sum(c.values())
    print(f"{len(rep)} pages × {len(a.widths.split(','))} widths: {total} findings", dict(c))
    raise SystemExit(1 if total else 0)


if __name__ == "__main__":
    main()
