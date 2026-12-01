"""Make the PUBLIC (prod) copy of the InteractiveRxn app from a synced copy of its site/dist.

    python scripts/irxn_prod_filter.py dist/prod/interactiverxn [--rdkit path/to/rdkit_dir]

What prod leaves out (dev keeps all of it), and why:
  * The literature (Jaworski) gold reactions — 500 rows of the 2,100-reaction explorer. They are partly
    Reaxys-derived and reach us via Lin et al.'s LGPL-2.1 repository, so public redistribution of the rows is not
    clearly allowed. Removed from reactions.json, embeddings.json and the per-reaction chunks (rxnxy, rxntools,
    rxnabbr files 016-020, which hold only those rows). Aggregate benchmark numbers stay.
  * The 8 "explicit vs implicit H" mechanism examples from Rad-6-RE and the log-rate set (data licences unread /
    none found). E2/SN2 (QMrxn20), RGD1 and RDB7 examples stay.
  * Data page: only tier-1 (open-licence) folders, the open-licence Spaces and model repos, and the survey rows
    marked tier 1; no link to the private survey doc.
  * Links to individual blog posts (the series is dev-only): post lists and "Related writing" blocks are replaced
    by a pointer to the /blog/ overview.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
from pathlib import Path

GATED_MECH_PREFIX = ("h_rad6re:", "h_lograte:")
LIT_NOTE = ('<li><b>Public copy</b>: the literature (Jaworski) reactions are left out of this public site, because the rows '
            'are partly Reaxys-derived and their licence does not clearly allow redistribution; benchmark totals that '
            'include them are still shown. The Rad-6-RE and log-rate examples are left out for the same reason.</li>')


def jdump(p: Path, obj):
    p.write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("app", type=Path)
    ap.add_argument("--rdkit", type=Path, help="directory with RDKit_minimal.js/.wasm/LICENSE to ship")
    a = ap.parse_args()
    app, data = a.app, a.app / "data"

    # 1. reactions explorer: drop the literature rows
    rx = json.loads((data / "reactions.json").read_text())
    drop_ids = {r["id"] for r in rx["reactions"] if r["set"] == "indist"}
    drop_k = {r["k"] for r in rx["reactions"] if r["set"] == "indist"}
    rx["reactions"] = [r for r in rx["reactions"] if r["set"] != "indist"]
    rx["public_note"] = "literature (Jaworski) rows omitted from the public copy"
    jdump(data / "reactions.json", rx)
    for sub in ("rxnxy", "rxntools", "rxnabbr"):
        for f in sorted((data / sub).glob("*.json")):
            lo = int(f.stem) * 100
            ks = set(range(lo, lo + 100))
            if ks <= drop_k:
                f.unlink()
            elif ks & drop_k:
                rows = json.loads(f.read_text())
                jdump(f, [None if lo + i in drop_k else r for i, r in enumerate(rows)])
    em = json.loads((data / "embeddings.json").read_text())
    keep = [i for i, x in enumerate(em["ids"]) if x not in drop_ids]
    em["ids"] = [em["ids"][i] for i in keep]
    for m in em["maps"].values():
        m["xy"] = [m["xy"][i] for i in keep]
    jdump(data / "embeddings.json", em)

    # 2. mechanism examples with unread / missing data licences
    mech = json.loads((data / "mechanisms.json").read_text())
    jdump(data / "mechanisms.json", [m for m in mech if not str(m.get("id", "")).startswith(GATED_MECH_PREFIX)])

    # 3. data page: open tiers only
    ds = json.loads((data / "datasets.json").read_text())
    ds["tiers"] = [t for t in ds["tiers"] if t["tier"] == 1]
    ds["inventory"] = [r for r in ds["inventory"] if str(r.get("Tier", "")).strip() == "1"]
    ds["spaces"] = [s for s in ds["spaces"] if not str(s.get("licence", "")).lower().startswith("none")]
    ds["models"] = [m for m in ds["models"] if m != "heid-cgr-chemprop"]
    ds["survey_doc"] = ""
    ds["public_note"] = "public copy: open-licence (tier 1) folders only"
    jdump(data / "datasets.json", ds)
    js = app / "js" / "data.js"
    s = js.read_text()
    s = s.replace("$('dt-tiers').innerHTML = [1, 2, 3].map(", "$('dt-tiers').innerHTML = [1].map(")
    s = s.replace("$('sv-doc').href = D.survey_doc;", "if (D.survey_doc) $('sv-doc').href = D.survey_doc; else { const e = $('sv-doc'); if (e) e.replaceWith(document.createTextNode('the survey')); }")
    js.write_text(s)

    # 4. pages: no links to individual posts; literature filter and credits note
    for page in app.glob("*.html"):
        h = page.read_text()
        h = re.sub(r'<section class="wrap related-writing".*?</section>\s*', "", h, flags=re.S)
        h = re.sub(r'\s*<ol class="posts two">.*?</ol>', "", h, flags=re.S)
        h = re.sub(r'<ol class="posts[^"]*">.*?</ol>',
                   '<p class="sub">The posts are being prepared; the <a href="../blog/">writing overview</a> says what they cover.</p>', h, flags=re.S)
        h = re.sub(r'<a href="https://saimahitvaddadi\.github\.io/blog/[a-z0-9-]+/?">(.*?)</a>', r"\1", h, flags=re.S)
        h = h.replace("https://saimahitvaddadi.github.io/blog/", "../blog/")
        h = h.replace('The series lives on <a href="../blog/">saimahitvaddadi.github.io/blog</a>.', 'The series is being prepared; the <a href="../blog/">writing overview</a> says what it will cover.')
        if page.name == "reactions.html":
            h = h.replace("Benchmark data · 2,100 reactions", "Benchmark data · 1,600 reactions (public copy)")
            h = h.replace("Map of the 2,100 reactions", "Map of the 1,600 reactions")
            h = h.replace("The 2,100 reactions with known atom maps that the", "The RGD1 and RDB7 reactions with known atom maps that the")
            h = h.replace("1,200 RGD1 and 400 RDB7 elementary steps, and 500 expert-mapped literature reactions (Jaworski et al.’s golden set).",
                          "1,200 RGD1 and 400 RDB7 elementary steps. The benchmark's 500 expert-mapped literature reactions (Jaworski et al.’s golden set) are left out of this public copy because their licence does not clearly allow redistribution; the benchmark totals still include them.")
        if page.name == "index.html":
            h = h.replace("All 2,100 benchmark reactions on a map", "The 1,600 RGD1 and RDB7 benchmark reactions on a map")
            h = re.sub(r'\s*<label><input type="checkbox" data-set="indist" checked> Literature</label>', "", h)
        if page.name == "index.html" and LIT_NOTE not in h:
            h = h.replace("<h3>Data</h3><ul class=\"tight\">", "<h3>Data</h3><ul class=\"tight\">\n          " + LIT_NOTE, 1)
        page.write_text(h)

    # 5. RDKit.js for live drawing (BSD-3-Clause; its licence ships alongside)
    if a.rdkit:
        (app / "rdkit").mkdir(exist_ok=True)
        for f in ("RDKit_minimal.js", "RDKit_minimal.wasm", "LICENSE"):
            shutil.copy2(a.rdkit / f, app / "rdkit" / f)
    print(f"public copy: dropped {len(drop_ids)} literature rows, {len(mech) - len(json.loads((data / 'mechanisms.json').read_text()))} mechanism examples; "
          f"{len(ds['tiers'])} open folders; rdkit={'yes' if a.rdkit else 'no'}")


if __name__ == "__main__":
    main()
