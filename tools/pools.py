"""Writes src/kept.js: the larger pools DefiLlama lists, so that a pool can be named without reading the 13 MB list. Only names and ids are used.
The file is not in this repository: DefiLlama asks for permission before its data is republished, so build it on your own machine.
Usage: python3 tools/pools.py  (reads https://yields.llama.fi/pools)"""
import datetime, json, os, tempfile, urllib.request
MAX = 96 << 20  # largest reply accepted
req = urllib.request.Request("https://yields.llama.fi/pools", headers={"user-agent": "record-reader/1.0"})
with urllib.request.urlopen(req, timeout=120) as resp:
    raw = resp.read(MAX + 1)
assert len(raw) <= MAX, "reply too large"
rows = [p for p in json.loads(raw)["data"] if p["tvlUsd"] >= 5e5 and p["apy"] is not None]
assert len(rows) > 1500, len(rows)
rows.sort(key=lambda p: -p["tvlUsd"])
chains, projects = sorted({p["chain"] for p in rows}), sorted({p["project"] for p in rows})
r = lambda x: None if x is None else round(x, 3)
out = [[chains.index(p["chain"]), projects.index(p["project"]), p["symbol"], p["pool"], round(p["tvlUsd"]), r(p["apy"]), (1 if p["stablecoin"] else 0) + (2 if p["exposure"] == "multi" else 0) + (4 if p["outlier"] else 0), p["poolMeta"] or 0] for p in rows]
day = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
body = json.dumps({"day": day, "chains": chains, "projects": projects, "rows": out}, ensure_ascii=False, separators=(",", ":"))
target = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "kept.js"))
fd, tmp = tempfile.mkstemp(dir=os.path.dirname(target), suffix=".tmp")
with os.fdopen(fd, "w") as f:
    f.write("// The larger pools of DefiLlama's list, written by tools/pools.py. Only names and ids are used from here: every yield given is read live.\n"
            "// Built locally. Do not commit or publish this file: DefiLlama asks for permission before its data is republished.\n"
            "export const KEPT = JSON.parse(" + json.dumps(body, ensure_ascii=False) + ");\n")
os.replace(tmp, target)
print(day, len(out), "pools", len(body), "bytes")
