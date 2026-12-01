#!/usr/bin/env python3
"""Bring text edited on the Design canvas ("Site Refresh — v3 design") into the site's page copy.

The site's pages started as the canvas artboards (src/pages/<Page>.dc.html) and have since been
adjusted for the site (dev/prod marks, layout fixes), so files are not copied over. Only TEXT moves:
each artboard's text blocks are aligned with the page's keyed blocks (scripts/content.py) and every
block whose text differs becomes a proposed edit to src/content/pages/<Page>.json.

    # 1. export the canvas artboards to a folder (Claude can do this: "sync canvas to site"),
    #    one file per artboard, named like the site's pages: Home.dc.html, About.dc.html, …
    python scripts/canvas_sync.py --canvas canvas_export/                # report only (canvas_sync.md)
    python scripts/canvas_sync.py --canvas canvas_export/ --apply        # write the text edits
    # 2. review the diff, open a PR; on merge the build workflow rebuilds prod and dev.

Report sections per page:
  changed text    same block on both sides, new wording on the canvas → applied with --apply
  only on canvas  blocks the site doesn't have (new sections) → listed, not applied (needs layout work)
  only on site    blocks the canvas doesn't have (site-only additions, or removed on the canvas) → listed
Pages whose artboard is missing from the export are skipped.
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import content  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]


def plain(t: str) -> str:
    t = re.sub(r"<[^>]+>", " ", t)
    t = re.sub(r"&nbsp;|&#160;", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def page_pairs(canvas_file: Path, site_file: Path):
    cs = canvas_file.read_text()
    canvas = [{"tag": b["tag"], "text": cs[b["inner_start"]:b["inner_end"]]} for b in content.blocks(cs)]
    name = site_file.name.removesuffix(".dc.html")
    doc = content.load(name) or content.document(site_file)
    texts = {b["key"]: b["text"] for b in doc["blocks"]}
    ss = site_file.read_text()
    site = [{"tag": b["tag"], "key": b["key"], "text": texts.get(b["key"], ss[b["inner_start"]:b["inner_end"]])}
            for b in content.blocks(ss)]
    a = [f'{x["tag"]}|{plain(x["text"])}' for x in site]
    b = [f'{x["tag"]}|{plain(x["text"])}' for x in canvas]
    changed, only_canvas, only_site = [], [], []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal":
            continue
        if op == "replace":
            # pair blocks one-to-one where the tags match and the wording is recognisably the same block
            k = 0
            for i in range(i1, i2):
                if k >= j2 - j1:
                    only_site.append(site[i])
                    continue
                c = canvas[j1 + k]
                sim = difflib.SequenceMatcher(None, plain(site[i]["text"]), plain(c["text"])).ratio()
                if c["tag"] == site[i]["tag"] and sim >= 0.35:
                    changed.append({"key": site[i]["key"], "tag": c["tag"], "old": site[i]["text"], "new": c["text"], "similarity": round(sim, 2)})
                    k += 1
                else:
                    only_site.append(site[i])
            only_canvas += canvas[j1 + k:j2]
        elif op == "delete":
            only_site += site[i1:i2]
        elif op == "insert":
            only_canvas += canvas[j1:j2]
    return changed, only_canvas, only_site


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--canvas", type=Path, required=True, help="folder of exported artboards (<Page>.dc.html)")
    ap.add_argument("--apply", action="store_true", help="write changed text into src/content/pages/*.json")
    ap.add_argument("--report", type=Path, default=ROOT / "canvas_sync.md")
    ap.add_argument("--json", type=Path, default=None)
    a = ap.parse_args()
    lines = ["# Canvas → site text sync", ""]
    summary, out = [], {}
    for site_file in sorted(content.PAGES.glob("*.dc.html")):
        name = site_file.name.removesuffix(".dc.html")
        cf = a.canvas / site_file.name
        if not cf.exists():
            continue
        changed, only_c, only_s = page_pairs(cf, site_file)
        out[name] = {"changed": changed, "only_canvas": [plain(x["text"]) for x in only_c], "only_site": [{"key": x["key"], "text": plain(x["text"])} for x in only_s]}
        summary.append((name, len(changed), len(only_c), len(only_s)))
        if not (changed or only_c or only_s):
            continue
        lines += [f"## {name}", ""]
        for c in changed:
            lines += [f"- **{c['key']}** ({c['tag']}, similarity {c['similarity']})", f"  - site: {plain(c['old'])[:240]}", f"  - canvas: {plain(c['new'])[:240]}"]
        if only_c:
            lines += ["", "Only on the canvas (not applied):"] + [f"- {plain(x['text'])[:200]}" for x in only_c]
        if only_s:
            lines += ["", "Only on the site:"] + [f"- {x['key']}: {plain(x['text'])[:200]}" for x in only_s]
        lines.append("")
        if a.apply and changed:
            doc = content.load(name)
            new = {c["key"]: c["new"] for c in changed}
            for b in doc["blocks"]:
                if b["key"] in new:
                    b["text"] = new[b["key"]]
            content.save(doc, doc.get("route"))
    head = ["| Page | Changed text | Only on canvas | Only on site |", "|---|---|---|---|"] + [f"| {n} | {c} | {oc} | {os_} |" for n, c, oc, os_ in summary]
    a.report.write_text("\n".join(lines[:2] + head + [""] + lines[2:]) + "\n")
    if a.json:
        a.json.write_text(json.dumps(out, indent=1, ensure_ascii=False))
    tot = [sum(x[i] for x in summary) for i in (1, 2, 3)]
    print(f"{len(summary)} pages compared: {tot[0]} changed text blocks, {tot[1]} only on canvas, {tot[2]} only on site"
          + (" (applied)" if a.apply else "") + f" -> {a.report}")


if __name__ == "__main__":
    main()
