#!/usr/bin/env python3
"""Bundle src/ into one self-contained index.html.

src/index.html holds the markup with two markers:
  /*@CSS*/  -> replaced by every file in src/css (sorted)
  /*@JS*/   -> replaced by every file in src/js (sorted), wrapped in one IIFE
Run:  python3 build.py
"""
import pathlib, re, sys

root = pathlib.Path(__file__).parent
src = root / "src"

def cat(folder, ext):
    parts = []
    for f in sorted((src / folder).glob("*" + ext)):
        parts.append(f"/* ---- {f.name} ---- */\n" + f.read_text(encoding='utf-8'))
    return "\n".join(parts)

html = (src / "index.html").read_text(encoding='utf-8')
css = cat("css", ".css")
js = "(() => {\n'use strict';\n" + cat("js", ".js") + "\n})();"
if "</script" in js:
    sys.exit("error: a JS source contains '</script' which would break the bundle")
out = html.replace("/*@CSS*/", css).replace("/*@JS*/", js)
(root / "index.html").write_text(out, encoding='utf-8', newline='')
print(f"index.html  {len(out)/1024:.0f} KB")

# The shareable app: the same single file under a friendly name, in a folder that sorts to the top.
# This is the only thing anyone needs to run or share Phosphor. Rebuilt every time, so it is never stale.
# The version comes from the VERSION file; older copies are removed so only the current one is there.
version = (root / "VERSION").read_text(encoding='utf-8').strip()
share = root / "_SHARE — Phosphor FX Lab"
share.mkdir(exist_ok=True)
for old in share.glob("Phosphor FX Lab*.html"): old.unlink()
(share / f"Phosphor FX Lab v{version}.html").write_text(out, encoding='utf-8', newline='')
print(f"shared: Phosphor FX Lab v{version}.html")

# Local test build: same app plus embedded test images (test.html is generated, so it is not committed).
imgs = root / "test-assets" / "imgs.js"
if imgs.exists():
    helpers = (root / "test-assets" / "helpers.js").read_text(encoding='utf-8')
    test = out.replace('<script id="ph-main">\n(() => {', "<script>" + imgs.read_text(encoding='utf-8') + "\n" + helpers + '</script>\n<script id="ph-main">\n(() => {', 1)
    # isolate test storage so testing never touches the real autosaved session
    test = test.replace("'phosphor:' + k", "'phosphor-test:' + k").replace("indexedDB.open('phosphor', 1)", "indexedDB.open('phosphor-test', 1)")
    test = test.replace('<title>', '<title>[TEST] ', 1)
    (root / "test.html").write_text(test, encoding='utf-8', newline='')
