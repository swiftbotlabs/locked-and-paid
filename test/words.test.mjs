// Questions worded by other people: names said twice, ordinary words that are also names, renamed protocols, months, pools given by address.
import test from "node:test"; import assert from "node:assert/strict";
import { namesIn, monthEnd } from "../src/core.js"; import { givenTvl, givenYield } from "../src/given.js"; import { poolAddress } from "../src/pool.js"; import worker from "../src/index.js";
const L = [["Morpho", "Morpho"], ["Morpho Blue", "Morpho Blue"], ["USE", "USE"], ["Unit", "Unit"], ["Maple", "Maple"], ["Current", "Current"], ["Pendle Finance", "Pendle"], ["Pendle", "Pendle"]];
test("a name said twice is one name", () => { assert.deepEqual(namesIn("Look up `morpho-blue` (Morpho Blue), its TVL", L, true), ["Morpho Blue"]); assert.deepEqual(namesIn("Pendle (pendle) TVL, pendle only", L, true), ["Pendle"]); });
test("ordinary words are not protocols", () => { assert.deepEqual(namesIn("Current TVL of Pendle. Use DefiLlama and give the unit and the read time.", L, true), ["Pendle"]); assert.deepEqual(namesIn("Is Unit larger than Pendle?", L, true), ["Unit", "Pendle"]); assert.deepEqual(namesIn("Maple's TVL?", L, true), ["Maple"]); });
test("a month means its last day", () => { assert.equal(new Date(monthEnd("Lido TVL at the end of September 2026") * 1000).toISOString().slice(0, 10), "2026-09-30"); assert.equal(monthEnd("Lido's highest TVL in September 2026"), null); assert.equal(monthEnd("Lido TVL on 3 September 2026"), null); });
test("sums from the question's own figures", () => {
  assert.match(givenYield("A pool quotes 18% APR with weekly compounding. What is the APY?").answer, /^19\.68% APY/);
  assert.match(givenYield("Loan A: 0% interest and a one-time 2% borrowing fee. Loan B: 5% APR. Which is cheaper over 3 months?").answer, /^The loan with the yearly rate is cheaper: over 3 months it costs 1\.25%/);
  assert.match(givenTvl("TVL dropped 40% while the token price fell 10%. Did users withdraw?").answer, /^Yes\. .*33\.3%/); assert.equal(givenTvl("What is Lido's TVL?"), null);
});
test("pool addresses", () => { assert.equal(poolAddress("TVL of 7qbRF6YsyGuLUVs6Y1q64bdVrfe4ZcUUz1JRdoVNUJnm on Solana"), "7qbRF6YsyGuLUVs6Y1q64bdVrfe4ZcUUz1JRdoVNUJnm"); assert.equal(poolAddress("liquidity of 0x833589fcd6edb6e08f4c7c32d4f71b54bda02913 on Base"), null); });
const day = (s) => Date.parse(`${s}T00:00:00Z`) / 1000;
const fake = async (url) => { const u = String(url), J = (x) => new Response(JSON.stringify(x));
  if (u.includes("/v2/chains")) return J([{ name: "Ethereum", tvl: 5e10 }]);
  if (u.includes("lite/protocols2")) return J({ parentProtocols: [{ id: "parent#yarn", name: "Yarn" }], protocols: [["Yarn Finance", 2e8], ["Unit", 9e8], ["USE", 5], ["EigenCloud", 3e9]].map(([name, tvl]) => ({ name, tvl, parentProtocol: name === "Yarn Finance" ? "parent#yarn" : undefined, category: "Yield", chainTvls: { Ethereum: { tvl } } })) });
  if (u.includes("/protocol/yarn-finance")) return J({ tvl: [{ date: day("2026-03-02"), totalLiquidityUSD: 1e8 }, { date: day("2026-05-04"), totalLiquidityUSD: 1.5e8 }] });
  return new Response("{}", { status: 404 }); };
const ask = async (q) => { const f = globalThis.fetch; globalThis.fetch = fake; try { return (await (await worker.fetch(new Request("http://x/v1/tvl?" + new URLSearchParams({ query: q })), {})).json()).answer; } finally { globalThis.fetch = f; } };
test("one protocol between two dates gives the change", async () => { assert.equal(await ask("How did Yarn Finance's (yarn-finance) TVL move between 2026-03-02 and 4 May 2026? Use DefiLlama."), "Yarn Finance TVL grew 50.0%, from $100.0 million on 2 March 2026 to $150.0 million on 4 May 2026."); });
test("a renamed protocol, its unit and the read time", async () => { assert.match(await ask("TVL of eigenlayer, and as of when? Give the unit and the read time too."), /^\$3\.00 billion is locked in EigenCloud\. Read at \d\d:\d\d UTC on .*in US dollars\.$/); });
