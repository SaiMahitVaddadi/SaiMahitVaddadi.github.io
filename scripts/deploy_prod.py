#!/usr/bin/env python3
"""Put the prod build at the repository root, which is what GitHub Pages serves.

    python scripts/build.py --target prod && python scripts/prerender.py dist/prod \
      && python scripts/check.py dist/prod --old-urls scripts/old-urls.txt && python scripts/deploy_prod.py

Removes what the previous deploy wrote (listed in .site-generated, plus the old Astro output on first
run), then copies dist/prod over. Never touches src/, scripts/, README.md or .git.
"""
from __future__ import annotations

import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KEEP = {".git", ".github", "src", "scripts", "dist", "README.md", ".gitignore", ".site-generated", "requirements.txt"}
LEGACY = ["_astro", "about", "blog", "consulting", "contact", "papers", "projects", "resume", "index.html", "llms.txt",
          "sitemap-0.xml", "sitemap-index.xml", "robots.txt", "favicon.svg", "favicon.ico", "og.svg", "_headers", "_redirects", "_config.yml"]


def main():
    dist = ROOT / "dist" / "prod"
    if not (dist / "index.html").exists():
        raise SystemExit("build first: python scripts/build.py --target prod")
    listed = ROOT / ".site-generated"
    old = listed.read_text().split() if listed.exists() else LEGACY
    for name in old:
        if name in KEEP:
            continue
        p = ROOT / name
        if p.is_dir():
            shutil.rmtree(p)
        elif p.exists():
            p.unlink()
    names = []
    for p in sorted(dist.iterdir()):
        if p.name in ("findings.json", "qa.json"):  # check.py / qa_layout.py reports
            continue
        dest = ROOT / p.name
        if p.is_dir():
            shutil.copytree(p, dest)
        else:
            shutil.copy(p, dest)
        names.append(p.name)
    listed.write_text("\n".join(names) + "\n")
    print(f"deployed {len(names)} top-level entries from dist/prod")


if __name__ == "__main__":
    main()
