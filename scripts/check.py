#!/usr/bin/env python3
"""Critic-style checks on a built target (after Morphogen's L0 gates): every page at phone and desktop
width — no page errors, no 4xx/5xx requests, no horizontal overflow, every internal link resolves —
plus, with --old-urls, that previously published URLs still answer.

    python scripts/check.py dist/prod [--old-urls urls.txt] [--shots DIR] [--allow-host fonts.googleapis.com]

Exit code 1 on any blocking finding; findings are written to <target>/findings.json.
"""
from __future__ import annotations

import argparse
import asyncio
import functools
import http.server
import json
import threading
import urllib.parse
from pathlib import Path

from playwright.async_api import async_playwright


def serve(root: Path) -> int:
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]


async def run(a):
    root = Path(a.target).resolve()
    port = serve(root)
    base = f"http://127.0.0.1:{port}"
    pages = sorted(p.relative_to(root).as_posix() for p in root.rglob("index.html") if "/interactiverxn/" not in "/" + p.relative_to(root).as_posix())
    findings, links = [], set()
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for width in (1280, 390):
            ctx = await b.new_context(viewport={"width": width, "height": 900})
            for rel in pages:
                pg = await ctx.new_page()
                errs, bad = [], []
                pg.on("pageerror", lambda e: errs.append(str(e)))
                pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
                pg.on("response", lambda r: r.status >= 400 and bad.append(f"{r.status} {r.url}"))
                await pg.goto(f"{base}/{rel}", wait_until="load")
                await pg.wait_for_timeout(900)
                ovf = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
                if width == 1280:
                    hrefs = await pg.evaluate("[...document.querySelectorAll('a[href]')].map(a => a.href)")
                    links.update(h for h in hrefs if h.startswith(base))
                await pg.close()
                errs = [e for e in errs if not any(h in e for h in a.allow_host)]
                for e in errs:
                    findings.append({"page": rel, "width": width, "kind": "error", "detail": e})
                for e in bad:
                    findings.append({"page": rel, "width": width, "kind": "http", "detail": e})
                if ovf > 1:
                    findings.append({"page": rel, "width": width, "kind": "overflow", "detail": f"{ovf}px"})
            await ctx.close()
        await b.close()
    for h in sorted(links):
        path = urllib.parse.urlparse(h).path
        f = root / path.lstrip("/")
        if path.endswith("/"):
            f = f / "index.html"
        if not f.exists():
            findings.append({"page": "(link)", "kind": "broken-link", "detail": path})
    if a.old_urls:
        for line in Path(a.old_urls).read_text().split():
            f = root / line.lstrip("/") / "index.html" if line.endswith("/") else root / line.lstrip("/")
            if not f.exists():
                findings.append({"page": line, "kind": "old-url-missing", "detail": line})
    (root / "findings.json").write_text(json.dumps(findings, indent=1))
    print(f"{len(pages)} pages × 2 widths, {len(links)} internal links: {len(findings)} findings")
    for f in findings[:40]:
        print(" ", f)
    return 1 if findings else 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("target")
    ap.add_argument("--old-urls")
    ap.add_argument("--allow-host", action="append", default=[])
    raise SystemExit(asyncio.run(run(ap.parse_args())))
