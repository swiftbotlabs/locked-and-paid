// One liquidity pool named by its address: read from GeckoTerminal; a past day comes from DefiLlama's daily series of the same pool.
import { getJson } from "./kit.js";
const NETS = [["solana", "solana", /\bsol(ana)?\b/i], ["ethereum", "eth", /\b(ethereum|mainnet)\b/i], ["base", "base", /\bbase\b/i], ["arbitrum", "arbitrum", /\barbitrum\b/i], ["optimism", "optimism", /\boptimism|op mainnet\b/i], ["polygon", "polygon_pos", /\bpolygon\b/i], ["bsc", "bsc", /\b(bsc|bnb)\b/i], ["avalanche", "avax", /\bavalanche\b/i]];
export const poolAddress = (q) => q.match(/(?<![A-Za-z0-9])[1-9A-HJ-NP-Za-km-z]{43,44}(?![A-Za-z0-9])/)?.[0] || (/\bpool\b/i.test(q) ? q.match(/\b0x[0-9a-fA-F]{40}\b/)?.[0] : null) || null;
export async function readPool(f, addr, question, days, { usd, say, poolList }) {
  const sol = !addr.startsWith("0x"), named = NETS.filter((n) => n[2].test(question)), nets = sol ? NETS.slice(0, 1) : named.length ? named : NETS.slice(1); let p = null, net = null;
  for (const n of nets) { const d = await getJson(f, `https://api.geckoterminal.com/api/v2/networks/${n[1]}/pools/${addr}?include=base_token,quote_token,dex`, { keep: 120 }).catch((e) => { if (/HTTP 404/.test(e.message)) return null; throw e; }); if (d?.data?.attributes) { p = d; net = n[0]; break; } }
  if (!p) return null;
  const a = p.data.attributes, by = (id) => (p.included || []).find((x) => x.id === id)?.attributes, R = p.data.relationships, now = +a.reserve_in_usd, dex = by(R.dex.data.id)?.name || R.dex.data.id, T = [R.base_token, R.quote_token].map((x) => ({ symbol: by(x.data.id)?.symbol, address: x.data.id.slice(x.data.id.indexOf("_") + 1) })), pair = a.pool_name || a.name, chain = net[0].toUpperCase() + net.slice(1).replace("sc", "SC");
  const made = /\b(made (up )?of|consist|compos|compris|include|what is (it|that)|what does)\b/i.test(question) ? ` It is the dollar value of the two tokens deposited in the pool, ${T.map((x) => x.symbol).join(" and ")}, not trading volume.` : "";
  const record = { pool: addr, network: net, dex, pair, tokens: T, reserve_now_usd: Math.round(now) }, base = { status: "ok", final: true, source: "GeckoTerminal", record, fields: { name: `${dex} ${pair}`, tvl_usd: Math.round(now) } };
  const day = days[0], today = Date.now() / 1000; if (!day || today - day < 86400) return { ...base, answer: `${usd(now)} is in the ${dex} ${pair} pool on ${chain} now.${made}` };
  let past = null; try {
    const key = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, ""), W = (x) => x.toLowerCase(), near = (await poolList(f)).filter((x) => key(x.chain) === key(net) && key(x.project).startsWith(key(dex).slice(0, 4)) && T.every((t) => (x.underlyingTokens || []).some((u) => W(u) === W(t.address)))).sort((x, y) => Math.abs(x.tvlUsd - now) - Math.abs(y.tvlUsd - now))[0];
    if (near && Math.abs(near.tvlUsd - now) <= 0.1 * now) { const L = (await getJson(f, `https://yields.llama.fi/chart/${near.pool}`, { keep: 3600 }, 12000)).data || [], hit = L.filter((x) => String(x.timestamp).slice(0, 10) === new Date(day * 1000).toISOString().slice(0, 10)).at(-1); if (hit?.tvlUsd > 0) past = hit; }
  } catch { /* no daily series */ }
  if (!past) return { ...base, status: "partial", answer: `No published figure for this pool on ${say(day)} was found. The ${dex} ${pair} pool on ${chain} holds ${usd(now)} now.${made}` };
  record.on = { date: say(day), read: past.timestamp, tvl_usd: past.tvlUsd }; return { ...base, source: "DefiLlama daily series of the pool, matched through GeckoTerminal", fields: { ...base.fields, tvl_usd: past.tvlUsd }, answer: `${usd(past.tvlUsd)} was in the ${dex} ${pair} pool on ${chain} on ${say(day)}${/\d\d:\d\d/.test(question) ? " (daily value; none is published for the minute)" : ""}.${made}` };
}
