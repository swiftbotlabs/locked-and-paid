"""Writes src/history.js: the daily value locked of the largest DeFi protocols, read from DefiLlama's open API.
Past days come from this file, because the live history of a large protocol can take more than 15 seconds to read.
The file is not in this repository: DefiLlama asks for permission before its data is republished, so build it on your own machine.

Usage: python3 tools/history.py                 (about 300 protocols; several minutes)
       python3 tools/history.py --only Aave,Lido (just these, to try it)
Packing: one string per protocol, four base-36 characters a day (exponent, then a 4-digit mantissa), from its first day to yesterday (UTC)."""
import argparse, concurrent.futures as cf, datetime as dt, json, os, re, sys, tempfile, time, urllib.parse, urllib.request, zlib

MAX = 160 << 20  # largest reply accepted, after decompression
HEAD = {"User-Agent": "record-reader/1.0", "Accept-Encoding": "gzip"}
EXTRA = ["Aave", "Uniswap", "Curve Finance", "Lido", "MakerDAO", "Sky", "Compound Finance", "Balancer", "GMX", "PancakeSwap", "SushiSwap", "Yearn Finance",
         "Convex Finance", "Frax Finance", "Synthetix", "dYdX", "Aerodrome", "Velodrome", "Jupiter", "Raydium", "Orca", "Kamino", "Marinade", "Jito", "Morpho",
         "Spark", "Pendle", "EigenLayer", "EigenCloud", "Rocket Pool", "ether.fi", "Ethena", "Hyperliquid", "Trader Joe", "JustLend", "Venus", "Venus Finance",
         "Euler", "Fluid", "Maple", "Ondo Finance", "Stargate Finance", "Across", "Liquity", "Camelot", "Benqi", "Bancor", "1inch Network", "Anchor", "Quickswap",
         "Osmosis DEX"]
OFF = re.compile(r"-|^(staking|pool2|borrowed|vesting|treasury|offers|doublecounted|liquidstaking|dcAndLsOverlap)$", re.I)  # the same parts src/core.js leaves out
D36 = "0123456789abcdefghijklmnopqrstuvwxyz"


def get(url, timeout=100):
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEAD), timeout=timeout) as r:
        raw = r.read(MAX + 1)
    if len(raw) > MAX:
        raise ValueError("reply too large")
    if raw[:2] == b"\x1f\x8b":
        z = zlib.decompressobj(16 + zlib.MAX_WBITS)
        raw = z.decompress(raw, MAX + 1)
        if len(raw) > MAX or z.unconsumed_tail:
            raise ValueError("reply too large once unpacked")
    return json.loads(raw)


def tok(v):
    if not v or v < 1:
        return "0000"
    e = 0
    while v >= 9999.5:
        v /= 10; e += 1
    while v < 1000 and e > 0:
        v *= 10; e -= 1
    m = round(v)
    return D36[e] + D36[m // 1296] + D36[m // 36 % 36] + D36[m % 36]


def names_to_read(only):
    if only:
        return [n.strip() for n in only.split(",") if n.strip()]
    lite = get("https://api.llama.fi/lite/protocols2")
    by, parents = {}, {p["id"]: p["name"] for p in lite["parentProtocols"]}
    for p in lite["protocols"]:
        by.setdefault(p.get("parentProtocol") or p["name"], []).append(p)
    groups = sorted(((sum(x.get("tvl") or 0 for x in v if x.get("category") != "CEX"), parents.get(k, k)) for k, v in by.items()), reverse=True)
    single = sorted(((p.get("tvl") or 0, p["name"]) for p in lite["protocols"] if p.get("category") not in ("CEX", "Chain")), reverse=True)
    return list(dict.fromkeys([n for v, n in groups[:170] if v > 0] + [n for v, n in single[:120]] + EXTRA))


def main():
    a = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    a.add_argument("--only", help="comma-separated protocol names, instead of the largest ones")
    a.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "history.js"))
    args = a.parse_args()
    end = int(time.time() // 86400) - 1  # yesterday, UTC

    def one(n):
        s, err = n.lower().replace(" ", "-"), None
        for _ in range(3):
            try:
                d, days = get(f"https://api.llama.fi/updatedProtocol/{urllib.parse.quote(s, safe='-.')}"), {}
                for chain, v in (d.get("chainTvls") or {}).items():
                    if OFF.search(chain):
                        continue
                    for x in v.get("tvl") or []:
                        k = int(x["date"] // 86400)
                        if x["date"] % 86400 < 43200 or k not in days:  # the first reading of a day, added up across chains
                            days[k] = days.get(k, 0) + (x["totalLiquidityUSD"] or 0)
                days = {k: v for k, v in days.items() if k <= end}
                ks = sorted(k for k in days if days[k] >= 1)
                if len(ks) < 60:
                    return n, None, "short"
                return n, (s, ks[0], "".join(tok(days.get(k, 0)) for k in range(ks[0], ks[-1] + 1)), ks[-1]), None
            except Exception as e:  # noqa: BLE001 - one protocol that fails is listed as missing, never guessed
                err = type(e).__name__ + ": " + str(e)[:80]; time.sleep(3)
        return n, None, err

    names, out, bad = names_to_read(args.only), {}, []
    with cf.ThreadPoolExecutor(4) as ex:
        for n, r, e in ex.map(one, names):
            if r and r[3] >= end - 3:
                out[r[0]] = [r[1], r[2]]
            else:
                bad.append((n, e or "not up to date"))
    if not out:
        sys.exit(f"nothing read ({len(names)} asked); {bad[:5]}")
    day = dt.date.fromordinal(719163 + end).isoformat()
    body = (f"// Daily value locked of {len(out)} large protocols up to {day}, read from DefiLlama by tools/history.py (four base-36 characters a day, exponent then mantissa).\n"
            f"// Built locally. Do not commit or publish this file: DefiLlama asks for permission before its data is republished.\n"
            f'export const HIST_END = "{day}";\nexport const HIST = ' + json.dumps(out, separators=(",", ":")) + ";\n")
    target = os.path.realpath(args.out)
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(target), suffix=".tmp")
    with os.fdopen(fd, "w") as f:
        f.write(body)
    os.replace(tmp, target)
    print(len(names), "asked,", len(out), "kept, up to", day, "| missing:", bad[:40])


if __name__ == "__main__":
    main()
