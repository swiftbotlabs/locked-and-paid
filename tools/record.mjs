// Records the live source replies the offline tests replay: node tools/record.mjs
// It runs every case in test/cases.json against the live sources, prints each answer with any expected words it lacks, and writes
// test/fixtures.json (not in this repository: it holds DefiLlama replies, and DefiLlama asks for permission before its data is republished).
import fs from "node:fs";
const root = new URL("../", import.meta.url), J = JSON.parse(fs.readFileSync(new URL("test/cases.json", root), "utf8")), FX = {}, real = globalThis.fetch, log = console.log, MAX = 64 << 20;
const worker = (await import(new URL("src/index.js", root))).default; console.log = () => {};
const words = JSON.stringify(J).toLowerCase();
globalThis.fetch = async (u, o) => {
  const r = await real(u, o); let b = await r.text(); if (b.length > MAX) throw new Error(`reply over ${MAX} bytes: ${u}`);
  if (/yields\.llama\.fi\/pools$/.test(String(u)) && r.ok) { const k = JSON.parse(b); k.data = k.data.filter((x) => x.tvlUsd > 2e7 || (x.chain === "Arbitrum" && /USD(T|₮)/.test(x.symbol))).map(({ predictions, ...x }) => x); b = JSON.stringify(k); } // only what the cases can use
  if (/lite\/protocols2/.test(String(u)) && r.ok) { const k = JSON.parse(b), big = new Set(k.protocols.filter((x) => x.tvl > 2e8 || words.includes(x.name.toLowerCase())).map((x) => x.parentProtocol || x.name)); k.protocols = k.protocols.filter((x) => big.has(x.parentProtocol || x.name)); b = JSON.stringify(k); }
  FX[o?.body ? `${u} ${o.body}` : String(u)] = { status: r.status, body: b }; return new Response(b, { status: r.status });
};
FX["@now"] = new Date().toISOString(); let missing = 0;
for (const c of [...J.cases, ...J.changed]) {
  const d = await (await worker.fetch(new Request(`http://x${c.route}?${new URLSearchParams({ query: c.query })}`), {})).json();
  if (!J.cases.includes(c)) continue; const lack = c.must.filter((m) => !new RegExp(m, "i").test(d.answer)); missing += lack.length;
  log(d.status, "|", c.query.slice(0, 100), "\n   ", d.answer, lack.map((m) => `\n    MISSING ${m}`).join(""));
}
fs.writeFileSync(new URL("test/fixtures.json", root), JSON.stringify(FX, null, 1));
log(Object.keys(FX).length - 1, "replies written to test/fixtures.json;", missing ? `${missing} expected words missing: today's figures may differ from the cases, so check them` : "every case has its expected words");
