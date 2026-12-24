// The protocol list (7 MB) and the pool list (13 MB) take more processor time to read than one question may use. A timer reads each of them every half
// hour, cuts it down to the fields used here and puts it on a shelf (Workers KV); questions read the small copy. Without a shelf, or when the copy is
// older than three hours, the full list is read instead.
export const REAL = /-|^(staking|pool2|borrowed|vesting|treasury|offers|doublecounted|liquidstaking|dcAndLsOverlap)$/i;
const n = (v) => (Number.isFinite(v) ? Math.round(v) : null), four = (x) => [n(x.tvl), n(x.tvlPrevDay), n(x.tvlPrevWeek), n(x.tvlPrevMonth)], open = ([tvl, tvlPrevDay, tvlPrevWeek, tvlPrevMonth]) => ({ tvl, tvlPrevDay, tvlPrevWeek, tvlPrevMonth });
export const packProtocols = (d) => { if (!Array.isArray(d?.protocols) || !Array.isArray(d.parentProtocols)) throw new Error("api.llama.fi gave no protocol list");
  return { parents: d.parentProtocols.map((p) => ({ id: p.id, name: p.name, slug: p.slug, symbol: p.symbol, chains: p.chains })), rows: d.protocols.filter((p) => p.tvl > 0).map((p) => [p.name, p.category ?? null, p.parentProtocol ?? null, four(p), Object.entries(p.chainTvls || {}).filter(([c, v]) => !REAL.test(c) && v?.tvl > 0).map(([c, v]) => [c, ...four(v)])]) }; };
// the figures of each chain are unpacked only for the few protocols a question is about
class Protocol { constructor([name, category, parentProtocol, t, chains]) { this.name = name; this.category = category ?? undefined; this.parentProtocol = parentProtocol ?? undefined; [this.tvl, this.tvlPrevDay, this.tvlPrevWeek, this.tvlPrevMonth] = t; this.packed = chains; }
  get chainTvls() { return (this.byChain ??= Object.fromEntries(this.packed.map(([c, ...v]) => [c, open(v)]))); } }
export const openProtocols = (s) => ({ parentProtocols: s.parents, protocols: s.rows.map((r) => new Protocol(r)) });
const FIELDS = ["chain", "project", "symbol", "pool", "tvlUsd", "apy", "apyBase", "apyReward", "apyPct7D", "apyMean30d", "stablecoin", "exposure", "outlier", "poolMeta"];
export const packPools = (d) => { if (!Array.isArray(d?.data) || !d.data.length) throw new Error("the source gave no pool list"); return d.data.map((p) => [...FIELDS.map((k) => (k === "tvlUsd" ? n(p[k]) : p[k] ?? null)), p.exposure === "multi" && p.tvlUsd > 1e5 ? p.underlyingTokens : undefined].filter((x, i) => i < FIELDS.length || x)); };
export const openPools = (L) => L.map((r) => { const o = { underlyingTokens: r[FIELDS.length] }; for (let i = 0; i < FIELDS.length; i++) o[FIELDS[i]] = r[i]; return o; });
export const LISTS = { protocols: ["https://api.llama.fi/lite/protocols2", packProtocols, openProtocols], pools: ["https://yields.llama.fi/pools", packPools, openPools] };
let KV = null; export const useShelf = (env) => { KV = env?.LISTS || KV; };
const HOURS = 3;
export async function fromShelf(name, now = Date.now()) { const h = KV && await KV.get(name, { type: "json", cacheTtl: 300 }).catch(() => null); return h && now - h.at < HOURS * 3600e3 ? h.v : null; }
export async function restock(name, kv, f = fetch) { const [url, pack] = LISTS[name], r = await f(url, { signal: AbortSignal.timeout(25000), headers: { accept: "application/json", "user-agent": "record-reader/1.0" } }); if (!r.ok) throw new Error(`${new URL(url).host} answered HTTP ${r.status}`);
  const v = pack(await r.json()); if (!(v.rows || v).length) throw new Error(`the ${name} list came empty`); await kv.put(name, JSON.stringify({ at: Date.now(), v })); return v; }
