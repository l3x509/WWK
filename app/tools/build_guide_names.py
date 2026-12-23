#!/usr/bin/env python3
"""Copies article titles from guides.py into public/data/guides.json ("names").

guides.json links movies to articles:
  movies  TMDb id -> article slug and the starting age that article recommends. The age replaces the
          automatic estimate on /title, so update it whenever the article's age changes. Add one line per new single-movie article
          (the id is the number in the themoviedb.org/movie/<id> address, with "m" in front).
  hide    TMDb ids (same "m123" form) that must never appear in the New movies row.
  names   filled in by this script.

Usage (from app/):   python3 tools/build_guide_names.py
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from guides import GUIDES
p = pathlib.Path("public/data/guides.json")
d = json.loads(p.read_text(encoding="utf-8"))
d["names"] = {k: v[0] for k, v in sorted(GUIDES.items())}
p.write_text(json.dumps(d, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("guide names:", len(d["names"]))
