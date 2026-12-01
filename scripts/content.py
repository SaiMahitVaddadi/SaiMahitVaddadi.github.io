"""Editable page copy for the design-canvas pages (src/pages/*.dc.html).

Every text block in a page carries a stable key in its source tag, `data-t="<Page>.<nnn>"`, and its
text lives in src/content/pages/<Page>.json:

    {"page": "About", "route": "/about/",
     "blocks": [{"key": "About.004", "where": "h2 · Background", "text": "Background"}, ...]}

The build (scripts/build.py) puts each block's text back into its tag and strips the `data-t`
attributes, so an unchanged content file gives byte-identical output. That makes the copy editable
in a Git-based CMS (Pages CMS, see .pages.yml) or by hand, and lets scripts/canvas_sync.py map text
changed on the Design canvas onto the same keys.

A "text block" is the outermost element whose content is text plus inline tags only (a, em, strong,
b, i, code, br, sub, sup, span, small, abbr, mark, s, u, kbd, time, cite, q), with no template holes
({{ … }}) and nothing inside <svg>, <script>, <style> or <sc-…> template tags. `text` is that
element's inner HTML, so inline markup and entities (&amp;) stay as they are.

    python scripts/content.py extract            # one-time: add data-t keys + write src/content/pages/*.json
    python scripts/content.py check              # every key in the pages has a content entry and vice versa
"""
from __future__ import annotations

import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGES = ROOT / "src" / "pages"
CONTENT = ROOT / "src" / "content" / "pages"

INLINE = {"a", "em", "strong", "b", "i", "code", "br", "sub", "sup", "span", "small", "abbr", "mark", "s", "u",
          "kbd", "time", "cite", "q"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
SKIP = {"svg", "script", "style", "template", "noscript", "helmet"}
KEY_ATTR = re.compile(r'\sdata-t="[^"]*"')


class _Tree(HTMLParser):
    """Element spans (character offsets) for a well-formed fragment."""

    def __init__(self, text: str):
        super().__init__(convert_charrefs=False)
        self.text = text
        self.lines = [0]
        for m in re.finditer("\n", text):
            self.lines.append(m.end())
        self.stack: list[dict] = []
        self.nodes: list[dict] = []
        self.feed(text)
        self.close()

    def _off(self):
        ln, col = self.getpos()
        return self.lines[ln - 1] + col

    def handle_starttag(self, tag, attrs):
        start = self._off()
        raw = self.get_starttag_text() or ""
        node = {"tag": tag, "start": start, "open_end": start + len(raw), "attrs": dict(attrs), "kids": [],
                "parent": self.stack[-1] if self.stack else None, "has_text": False, "bad": False}
        if node["parent"] is not None:
            node["parent"]["kids"].append(node)
        self.nodes.append(node)
        if tag in VOID:
            node["close_start"] = node["close_end"] = node["open_end"]
            return
        self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        start = self._off()
        raw = self.get_starttag_text() or ""
        node = {"tag": tag, "start": start, "open_end": start + len(raw), "attrs": dict(attrs), "kids": [],
                "parent": self.stack[-1] if self.stack else None, "has_text": False, "bad": False,
                "close_start": start + len(raw), "close_end": start + len(raw)}
        if node["parent"] is not None:
            node["parent"]["kids"].append(node)
        self.nodes.append(node)

    def handle_endtag(self, tag):
        start = self._off()
        end = self.text.find(">", start) + 1
        while self.stack:
            node = self.stack.pop()
            node["close_start"], node["close_end"] = start, end
            if node["tag"] == tag:
                break

    def handle_data(self, data):
        if self.stack and data.strip():
            self.stack[-1]["has_text"] = True


def _region(s: str) -> tuple[int, int]:
    """The page markup: after </helmet>, before the x-dc logic script (or </x-dc>)."""
    a = s.find("</helmet>")
    a = a + len("</helmet>") if a >= 0 else 0
    b = s.find('<script type="text/x-dc"', a)
    if b < 0:
        b = s.rfind("</x-dc>")
    return a, b


def _qualifies(node: dict, s: str) -> bool:
    if node["tag"] in SKIP or node["tag"].startswith("sc-") or node.get("close_start") is None:
        return False
    inner = s[node["open_end"]:node["close_start"]]
    if "{{" in inner or "<sc-" in inner or "<svg" in inner:
        return False

    def ok(n):
        return all(k["tag"] in INLINE and ok(k) for k in n["kids"])

    def text(n):
        return n["has_text"] or any(text(k) for k in n["kids"])
    return ok(node) and text(node)


def _inside_skip(node: dict) -> bool:
    p = node["parent"]
    while p is not None:
        if p["tag"] in SKIP or p["tag"].startswith("sc-"):
            return True
        p = p["parent"]
    return False


def blocks(s: str) -> list[dict]:
    """Outermost text blocks in a page source, in document order."""
    a, b = _region(s)
    region = s[a:b]
    tree = _Tree(region)
    out = []
    for n in tree.nodes:
        if _inside_skip(n) or not _qualifies(n, region):
            continue
        p = n["parent"]
        if p is not None and _qualifies(p, region):
            continue  # an ancestor is the block
        out.append({"tag": n["tag"], "key": n["attrs"].get("data-t"),
                    "open_start": a + n["start"], "open_end": a + n["open_end"],
                    "inner_start": a + n["open_end"], "inner_end": a + n["close_start"]})
    return out


def _plain(html_text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html_text)).strip()


def _where(s: str, blk: dict, last_heading: str) -> str:
    return f"{blk['tag']} · {last_heading[:60]}" if last_heading else blk["tag"]


def extract(page: Path) -> dict:
    """Add data-t keys to a page that has none yet, and return its content document."""
    s = page.read_text()
    name = page.name.removesuffix(".dc.html")
    bl = blocks(s)
    taken = {b["key"] for b in bl if b["key"]}
    n = max([int(k.split(".")[-1]) for k in taken if k.split(".")[-1].isdigit()] or [0])
    edits = []
    for b in bl:
        if not b["key"]:
            n += 1
            b["key"] = f"{name}.{n:03d}"
            tag_text = s[b["open_start"]:b["open_end"]]
            ins = b["open_end"] - (2 if tag_text.endswith("/>") else 1)
            edits.append((ins, f' data-t="{b["key"]}"'))
    for pos, txt in sorted(edits, reverse=True):
        s = s[:pos] + txt + s[pos:]
    if edits:
        page.write_text(s)
    return document(page)


def document(page: Path) -> dict:
    s = page.read_text()
    name = page.name.removesuffix(".dc.html")
    heading, out = "", []
    for b in blocks(s):
        text = s[b["inner_start"]:b["inner_end"]]
        if b["tag"] in ("h1", "h2", "h3", "h4"):
            heading = _plain(text)
        out.append({"key": b["key"], "where": _where(s, b, heading), "text": text})
    return {"page": name, "blocks": out}


def apply(s: str, content: dict | None) -> str:
    """Put content text back into the page source and strip the keys (build step)."""
    if content:
        texts = {b["key"]: b["text"] for b in content.get("blocks", []) if b.get("key")}
        reps = []
        for b in blocks(s):
            if b["key"] in texts and texts[b["key"]] != s[b["inner_start"]:b["inner_end"]]:
                reps.append((b["inner_start"], b["inner_end"], texts[b["key"]]))
        for a, z, t in sorted(reps, reverse=True):
            s = s[:a] + t + s[z:]
    return KEY_ATTR.sub("", s)


def load(name: str) -> dict | None:
    p = CONTENT / f"{name}.json"
    return json.loads(p.read_text()) if p.exists() else None


def save(doc: dict, route: str | None = None):
    CONTENT.mkdir(parents=True, exist_ok=True)
    out = {"page": doc["page"], **({"route": route} if route else {}), "blocks": doc["blocks"]}
    (CONTENT / f"{doc['page']}.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")


def _routes() -> dict:
    cfg = json.loads((ROOT / "src" / "site.json").read_text())
    r = {}
    for p in cfg["pages"]:
        dcs = p["dc"].values() if isinstance(p["dc"], dict) else [p["dc"]]
        for d in dcs:
            r.setdefault(d, p["route"])
    return r


def main(argv):
    cmd = argv[1] if len(argv) > 1 else "check"
    routes = _routes()
    bad = 0
    for page in sorted(PAGES.glob("*.dc.html")):
        name = page.name.removesuffix(".dc.html")
        if cmd == "extract":
            doc = extract(page)
            old = load(name)
            if old:  # keep text already edited in the content file
                prev = {b["key"]: b["text"] for b in old["blocks"]}
                for b in doc["blocks"]:
                    b["text"] = prev.get(b["key"], b["text"])
            save(doc, routes.get(name))
            print(f"{name}: {len(doc['blocks'])} blocks")
        else:
            keys = {b["key"] for b in blocks(page.read_text())}
            doc = load(name) or {"blocks": []}
            have = {b["key"] for b in doc["blocks"]}
            if keys != have:
                bad += 1
                print(f"{name}: {len(keys - have)} keys missing in content, {len(have - keys)} stale entries")
    if cmd == "check":
        print("content: ok" if not bad else f"content: {bad} page(s) out of sync — run: python scripts/content.py extract")
        return 1 if bad else 0
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
