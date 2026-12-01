#!/usr/bin/env python3
"""Pre-render the design-component pages to static HTML (so they read without JavaScript and for
search engines). Loads each built page in headless Chromium, waits for assets/dc.js to render it,
and writes the result between the <!--dc:pre--> markers. dc.js re-renders on load, so the page stays
interactive.

    python scripts/prerender.py dist/prod
"""
from __future__ import annotations

import asyncio
import functools
import http.server
import sys
import threading
from pathlib import Path

from playwright.async_api import async_playwright


def serve(root: Path) -> int:
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    h = functools.partial(Quiet, directory=str(root))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]


async def run(root: Path):
    port = serve(root)
    pages = [p for p in root.rglob("index.html") if "<!--dc:pre-->" in p.read_text()]
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
        for p in pages:
            rel = p.relative_to(root).as_posix()
            pg = await ctx.new_page()
            await pg.goto(f"http://127.0.0.1:{port}/{rel}")
            await pg.wait_for_selector("#dc-root[data-dc-ready]", timeout=15000)
            inner = await pg.evaluate("document.getElementById('dc-root').innerHTML")
            await pg.close()
            s = p.read_text()
            a, z = s.index("<!--dc:pre-->") + len("<!--dc:pre-->"), s.index("<!--/dc:pre-->")
            p.write_text(s[:a] + inner + s[z:])
        await b.close()
    print(f"pre-rendered {len(pages)} pages in {root}")


if __name__ == "__main__":
    asyncio.run(run(Path(sys.argv[1]).resolve()))
