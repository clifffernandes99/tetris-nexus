#!/usr/bin/env python3
"""Bundle web/ into a single self-contained HTML file and verify syntax & DOM IDs."""
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
OUT = ROOT / "dist" / "tetris-nexus.html"

html = (WEB / "index.html").read_text(encoding="utf-8")
css = (WEB / "styles.css").read_text(encoding="utf-8")
js = (WEB / "game.js").read_text(encoding="utf-8")

# 1. JS syntax check
res = subprocess.run(["node", "--check", str(WEB / "game.js")], capture_output=True, text=True)
if res.returncode != 0:
    print("JS syntax error:\n", res.stderr, file=sys.stderr)
    sys.exit(1)
print("JS syntax: OK")

# 2. DOM ID cross-check
ids = set(re.findall(r'id="([^"]+)"', html))
refs = set(re.findall(r"\$\('([^']+)'\)", js))
missing = sorted(refs - ids)
if missing:
    print("Missing DOM IDs referenced in game.js:", missing, file=sys.stderr)
    sys.exit(1)
print(f"DOM IDs: OK ({len(refs)} referenced, all present among {len(ids)})")

# 3. Inline CSS & JS into single self-contained HTML
bundled = html.replace('<link rel="stylesheet" href="styles.css" />', f"<style>\n{css}\n</style>")
bundled = bundled.replace('<script src="game.js"></script>', f"<script>\n{js}\n</script>")

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(bundled, encoding="utf-8")
print(f"Bundled: {OUT} ({len(bundled):,} bytes)")
