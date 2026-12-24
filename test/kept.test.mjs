// One named pool is answered without the large pool list; the figures still come from the pool's own live series.
import test from "node:test";
import assert from "node:assert/strict";
import { readYield } from "../src/core.js";
import { KEPT } from "../src/kept.js";
const NONE = !KEPT.rows.length && "src/kept.js is empty in this repository (DefiLlama asks for permission before its data is republished): build it with `python3 tools/pools.py`";
const lido = KEPT.rows.find((r) => KEPT.projects[r[1]] === "lido" && r[2] === "STETH")?.[3], now = Date.now(), iso = (d) => new Date(d).toISOString();
const row = (t, apy, tvlUsd = 2e9) => ({ timestamp: t, apy, apyBase: apy, apyReward: null, tvlUsd });
const SERIES = [row("2025-03-04T23:00:00.000Z", 3), row("2025-04-04T23:00:00.000Z", 3.25), row(iso(now - 2 * 864e5), 2.4), row(iso(now), 2.5)];
const src = (log, series = SERIES) => async (u) => { log.push(String(u)); if (String(u).includes(`/chart/${lido}`)) return new Response(JSON.stringify({ status: "success", data: series })); if (/\/pools$/.test(String(u))) return new Response("{}", { status: 503 }); return new Response("{}", { status: 404 }); };
test("a past day is read from the pool's series, and the large list is never asked", { skip: NONE }, async () => { const log = [], d = await readYield(src(log), {}, "What did Lido stETH pay on 4 March 2025?", {}); assert.match(d.answer, /paid 3\.00% APY on 4 March 2025/); assert.ok(!log.some((u) => /\/pools$/.test(u))); });
test("two days give the change in percentage points", { skip: NONE }, async () => { const d = await readYield(src([]), {}, "How did the Lido stETH APY change from 2025-03-04 to 2025-04-04, in basis points?", {}); assert.match(d.answer, /^\+0\.25 percentage points \(25 basis points\): .* went from 3\.00% APY on 4 March 2025 to 3\.25% on 4 April 2025/); });
test("today's rate comes from the series when the list does not come, never from the kept file", { skip: NONE }, async () => { const d = await readYield(src([]), {}, "What does Lido stETH pay now, and what is its TVL?", {}); assert.match(d.answer, /pays 2\.50% APY now\. It holds \$2\.00 billion in deposits/); });
test("an old series is not passed off as today's rate", { skip: NONE }, async () => { await assert.rejects(readYield(src([], SERIES.slice(0, 2)), {}, "What does Lido stETH pay now?", {})); });
