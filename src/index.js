// Locked and Paid: value locked in a protocol or chain, and what a pool pays.
import { TERMS } from "./terms.js";
import { makeWorker } from "./kit.js";
import { readTvl, readYield } from "./core.js";
import { restock, useShelf } from "./shelf.js";
import { MINER_YAML } from "./yaml.js";
import { MINER_YAML as V1 } from "./yaml_v1.js"; // first text, kept as it was at its own address
// APY in basis points beside the percentage, for callers that read fields
const shape = ({ fields: x }) => (typeof x.apy_percent === "number" ? { apy_bps: Math.round(x.apy_percent * 100) } : {});
export { Budget } from "./budget.js"; // the daily limit on model calls
const app = makeWorker({
  terms: TERMS,
  version: "1.1.0", title: "Locked and Paid", color: "#1d5c4a", yaml: V1, files: { "/miner-v2.yaml": MINER_YAML }, shape,
  lead: "How much is locked in a protocol or chain, now or on a past day, and what a pool pays.",
  routes: {
    "/v1/tvl": { label: "Value locked", read: readTvl, system: "You answer questions about total value locked (TVL). TVL is the dollar value of deposits, not market capitalisation and not trading volume. Chain figures leave out liquid staking and double-counted value; protocol figures leave out borrowed amounts and governance staking. A fall in TVL can come from falling token prices as well as withdrawals: separate the two when the question gives prices or token amounts. Give amounts in dollars with the date. Say which of two is larger when they are compared." },
    "/v1/yield": { label: "What a pool pays", read: readYield, system: "You answer questions about DeFi yields. APY includes compounding, APR does not: APY = (1 + APR/n)^n - 1. Base yield comes from fees or interest, reward yield from token incentives that can stop. Yields move daily and past yield is no promise. Staking a token pays its network's reward less the provider's fee. Give the APY as a percentage, and split base and reward when both exist and it matters. A very high yield on a small pool is a warning, not a recommendation." },
  },
  examples: [["/v1/tvl", "How much is locked in Aave V3 on Base?"], ["/v1/tvl", "On 3 March 2025, did Avalanche or Sui hold more total value locked?"], ["/v1/yield", "What does staking ETH with Lido pay right now?"]],
});
export default {
  ...app,
  fetch(request, env, ctx) { useShelf(env); return app.fetch(request, env, ctx); },
  // two timers, a quarter of an hour apart, so that each run reads one list
  async scheduled(event, env) { await restock(/^7,/.test(event.cron) ? "protocols" : "pools", env.LISTS); },
};
