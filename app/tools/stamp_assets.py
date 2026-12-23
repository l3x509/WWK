#!/usr/bin/env python3
"""Stamps shared CSS/JS links with a content hash (/wwk-core.css?v=1a2b3c4d) so browsers and the CDN
never pair a new page with an old saved stylesheet or script.

Usage (from app/):   python3 tools/stamp_assets.py
Run it LAST, after any change to a wwk-*.css / wwk-*.js file or after the other page tools.
npm test fails if a stamp is missing or out of date.
"""
import hashlib, pathlib, re

pub = pathlib.Path("public")
ver = {f.name: hashlib.sha256(f.read_bytes()).hexdigest()[:8] for p in ("wwk-*.css", "wwk-*.js") for f in pub.glob(p)}
rx = re.compile(r'((?:href|src)="/)(wwk-[\w-]+\.(?:css|js))(?:\?v=\w*)?"')
n = 0
for f in list(pub.glob("*.html")) + list((pub / "blog").glob("*.html")):
    old = f.read_text(encoding="utf-8")
    new = rx.sub(lambda m: f'{m[1]}{m[2]}?v={ver[m[2]]}"' if m[2] in ver else m[0], old)
    if new != old:
        f.write_text(new, encoding="utf-8"); n += 1
print(f"assets: stamped {n} pages", ver)
