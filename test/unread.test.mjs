// A source that did not answer is never reported as "no record": the reply says that part could not be read.
import test from "node:test";
import assert from "node:assert/strict";
import { flaw } from "../src/kit.js";
import worker from "../src/index.js";
test("a model's wording that drops the unread part is not used", () => {
  const r = { status: "ok", record: { a: "yes" }, answer: "A is there. B could not be read just now." };
  assert.match(flaw("A is there.", r, "Are A and B there?") || "", /source was not read/);
  assert.equal(flaw("A is there; B could not be read.", r, "Are A and B there?"), null);
});
const real = globalThis.fetch, st = globalThis.setTimeout;
async function ask(route, query, routes) {
  console.log = () => {}; globalThis.setTimeout = (f, ms, ...a) => st(f, ms > 0 && ms <= 1500 ? 1 : ms, ...a); // a new fetch each time, so no list is kept from the question before
  globalThis.fetch = async (u) => { for (const [re, body, status = 200] of routes) if (re.test(String(u))) return new Response(JSON.stringify(body), { status }); return new Response("busy", { status: 500 }); };
  try { return await (await worker.fetch(new Request(`https://x${route}?${new URLSearchParams({ query })}`), {}, { waitUntil() {} })).json(); } finally { globalThis.fetch = real; globalThis.setTimeout = st; }
}
const D = (s) => Date.parse(s) / 1000, TVL = "/v1/tvl", prot = (name, tvl, o = {}) => ({ name, category: "Lending", tvl, tvlPrevDay: tvl, tvlPrevWeek: tvl / 2, tvlPrevMonth: tvl, chainTvls: { Ethereum: { tvl, tvlPrevWeek: tvl / 2 } }, ...o });
const CH = [/v2\/chains/, [{ name: "Ethereum", tvl: 6e10 }, { name: "Arbitrum", tvl: 2e9 }]], LITE = (...protocols) => [/lite\/protocols2/, { parentProtocols: [], protocols }], A = prot("Tidewell", 4e9), B = prot("Larkspur", 3e9), HIST = (n, ...d) => [new RegExp(`/protocol/${n}`), { tvl: d.map(([x, v]) => ({ date: D(x), totalLiquidityUSD: v })) }];
test("an empty list is a failed read, not proof that a name is unknown", async () => {
  assert.match((await ask(TVL, "What is the TVL of Zorblatt?", [CH, LITE(A)])).answer, /No chain or protocol called "Zorblatt"/);
  assert.equal((await ask(TVL, "What is the TVL of Zorblatt?", [[/v2\/chains/, []], LITE()])).status, "error");
  const y = await ask("/v1/yield", "What is the USDC yield on Tidewell?", [[/yields/, { data: [] }]]); assert.equal(y.status, "error"); assert.doesNotMatch(y.answer, /No listed pool/);
});
test("a version without its earlier figure is not counted as growth", async () => {
  assert.match((await ask(TVL, "How did Tidewell TVL change over the last week?", [CH, LITE(A)])).answer, /grew 100\.0% over 7 days/);
  const r = await ask(TVL, "How did Tidewell TVL change over the last week?", [CH, LITE({ ...A, tvlPrevWeek: null })]); assert.doesNotMatch(r.answer, /grew|fell/); assert.match(r.answer, /no full figure for 7 days ago, so no change is given/);
});
test("a comparison names the side it has no figure for", async () => {
  const two = await ask(TVL, "Which holds more on Ethereum, Tidewell or Larkspur?", [CH, LITE(A, { ...B, chainTvls: { Arbitrum: { tvl: 3e9 } } })]); assert.match(two.answer, /^\$4\.00 billion is locked in Tidewell on Ethereum\. DefiLlama lists no Larkspur deployment on Ethereum\.$/);
  const c = await ask(TVL, "What is the TVL of the Ethereum chain?", [[/v2\/chains/, [{ name: "Ethereum", tvl: null }]], LITE(A)]); assert.doesNotMatch(c.answer, /\$0/); assert.equal(c.status, "not_found");
});
test("a past value is given for its own day, or said to be unread or missing", async () => {
  const Q = "What was the TVL of Tidewell on 10 June 2025?", H = HIST("tidewell", ["2025-06-08", 1e9]), L = [CH, LITE(A, B)];
  const up = await ask(TVL, Q, [...L, HIST("tidewell", ["2025-06-10", 1e9])]); assert.match(up.answer, /^\$1\.00 billion was locked in Tidewell on 10 June 2025/);
  assert.match((await ask(TVL, Q, [...L, H])).answer, /on 8 June 2025/); const none = await ask(TVL, Q, [...L, HIST("tidewell", ["2025-01-01", 1e9])]); assert.match(none.answer, /DefiLlama has no figure for Tidewell on 10 June 2025/); assert.equal(none.status, "not_found");
  const down = await ask(TVL, Q, L); assert.equal(down.status, "error"); assert.match(down.answer, /could not be read just now/);
  const cmp = "Compare the TVL of Tidewell and Larkspur on 10 June 2025.", both = [HIST("tidewell", ["2025-06-10", 1e9]), HIST("larkspur", ["2025-06-10", 2e9])]; assert.match((await ask(TVL, cmp, [...L, ...both])).answer, /^Larkspur held more on 10 June 2025: \$2\.00 billion against \$1\.00 billion in Tidewell/);
  const half = await ask(TVL, cmp, [...L, both[0]]); assert.equal(half.status, "error"); assert.match(half.answer, /history of Larkspur could not be read just now, so they are not compared/);
});
test("no pool is said only when a full pool list was read", async () => {
  const T = `0x${"ab".repeat(20)}`, Q = `How much liquidity does ${T} have on Base?`, NONE = [/dexscreener/, { pairs: null }];
  assert.match((await ask("/v1/tvl", Q, [[/geckoterminal/, {}, 404], NONE])).answer, /^No DEX pool holding/);
  const d = await ask("/v1/tvl", Q, [NONE]); assert.equal(d.status, "error"); assert.doesNotMatch(d.answer, /No DEX pool/); assert.equal((await ask("/v1/tvl", Q, [[/geckoterminal/, {}, 404], [/dexscreener/, {}]])).status, "error");
});
