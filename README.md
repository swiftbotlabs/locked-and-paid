# Locked and Paid

Total value locked in a chain now or on any past day, with peaks, lows, changes and side-by-side comparisons; value
locked in a protocol by version and chain, now or on a past day, with the change between two dates; one pool named by its
address; the DEX pool liquidity behind one token address; and the current yield of a pool, vault or staking protocol, split into base and reward
yield, or the highest-paying listed pools for a token.

A Telegraph miner for `TVL_LOOKUP_GENERAL`, `CRYPTO_YIELD_RATE_GENERAL`, running as a Cloudflare Worker.

Live: https://telegraph-m13-defi.swiftbotlab.workers.dev (try-it page) · YAML: [/miner-v2.yaml](https://telegraph-m13-defi.swiftbotlab.workers.dev/miner-v2.yaml)

## Endpoints

| Route | Answers |
| --- | --- |
| `GET /v1/tvl?query=...` | Dollar value locked in a chain or protocol, now or on a stated date, the change between two dates, which of several holds more, the largest chains or protocols, all of DeFi together, one pool by its address, or the pool liquidity of a token address. |
| `GET /v1/yield?query=...` | Current APY of a lending pool, vault, liquidity pool or staking protocol, in percent and basis points, with base and reward parts, the 30-day mean and the deposit size. APR to APY sums from the question's own figures. |

`query` is the full question in plain words. For example:

```
curl -G https://telegraph-m13-defi.swiftbotlab.workers.dev/v1/tvl --data-urlencode 'query=On 3 March 2025, did Avalanche or Sui hold more total value locked? Both figures.'
```

Every reply has `answer`, `confidence` and `status` (`ok`, `not_found`, `bad_input` or `error`), and `details.record` holds everything that was read.
When a source does not answer, the reply names the part that could not be read just now. An unread source is never reported as "no record".

Days can be said in words ("last Friday", "30 days ago"). A yield can be asked for on a past day, from the pool's own daily series. Exchanges are answered with the assets DefiLlama counts for them.

A question about a word of the subject, such as "Difference between APR and APY?", is answered from a handwritten table (`src/terms.js`) without a lookup.

## Sources

- DefiLlama: chain history, protocol list and yield pools (open API, no key).
- `src/history.js` and `src/kept.js` are empty in this repository. Two lists read from DefiLlama go there: the daily value locked of about 250 large protocols (`src/history.js`), so that past days answer in time, because the live history of a large protocol can take more than 15 seconds; and the names and ids of about 3,000 larger pools (`src/kept.js`), so that one named pool is found without reading the full pool list (13 MB). No yield is ever taken from the pool list, and the reply names the kept history in `record.history` when a high or a low comes from it. **The two lists are not included because DefiLlama's terms ask for permission before its data is republished.** The live miner uses lists built on 22 and 24 December 2026. Build your own from DefiLlama's open API:

  ```
  python3 tools/history.py    # src/history.js: about 300 protocols, several minutes (--only Aave,Lido to try it)
  python3 tools/pools.py      # src/kept.js
  ```

  Without them the miner still answers, reading every past day and every pool live, which can be too slow for the largest protocols.
- `src/shelf.js`: the protocol list (7 MB) and the pool list (13 MB) are read by two timers every half hour, cut down to the fields used here and put in Workers KV; questions read the small copy. Reading the long lists inside a question used so much processor time that the host dropped some requests. Without the copy, or when it is older than three hours, the full list is read. To run your own, create a namespace (`npx wrangler kv namespace create lists`) and put its id in `wrangler.toml`.
- GeckoTerminal, for the pool liquidity of a token address and for one pool now; DefiLlama's daily pool series for one pool on a past day. When it does not answer: DefiLlama DEX pools, then DEX Screener.

## Limits

- Chain figures leave out liquid staking and double-counted value, which is the DefiLlama default. Protocol figures leave out borrowed amounts and governance staking.
- The live history of the very largest protocols is too big to read in one request. For those, past days come only from the locally built `src/history.js`; days after it ends, or every past day without it, are not answered, only changes over 1, 7 and 30 days.
- The fallbacks for a token address count both sides of each pool, and the reply says so. DEX Screener lists at most 30 pools per token, so that figure is given as "at least".
- Yields are the values DefiLlama last computed, usually within the hour.

## When a language model is used

The records are always read by code. The model never supplies a record.

- **When:** after a successful read, a model compares the plain sentence with the question. If the sentence already answers it, the sentence is
  returned as it is. If something asked for is missing, the model writes a fuller `answer` from the record. It also answers questions that bring their
  own data and name nothing to look up.
- **Which one:** a small one, `gemma-4-26b-a4b-it`, compares (`glm-4.7-flash` when it does not reply). `gpt-oss-120b` answers questions that
  describe a situation or bring their own data. Each kind stands in for the other when it does not reply. All run on Cloudflare Workers AI. If none
  replies, you get the plain sentence.
- **Daily limit:** each miner spends a fixed amount on models per UTC day, and one caller at most half of it. After that every reply is the plain
  sentence, until midnight UTC. A question a model would have to answer from its own data then gets no answer.
- **What it sees:** the first 2,000 characters of the question and the first part of a long record.
- **The guard:** a model's wording is thrown away, and the plain sentence returned with a note in `details.note`,
  if it holds a figure that is in neither the record nor the question, if it calls a complete record incomplete, or if it does not open with the same
  yes or no as a plain sentence that gives one. The guard checks figures and the opening verdict, not every word. It lets through whole numbers up to 12, and it does not run on
  questions answered from their own data. When such an answer opens with "Confirmed", the words "On the facts given, nothing looked up:" stand before it.
- **How to tell:** `details.method` is `record` when no model worded the answer, `record, worded by a model` when one did, and
  `reasoning over the question's own data` when nothing was read. `details.model` names the model and `details.record_answer` keeps the plain sentence.

Questions and answers are written to the Worker's log, without the caller's address. Do not send secrets.

## Run and test

```
node tools/record.mjs         # records the live source replies the offline tests replay, into test/fixtures.json
npm test                      # offline: recorded source replies, plus tests that change a record and expect a changed answer
npx wrangler@4 dev            # local Worker on :8908
```

`test/fixtures.json` holds DefiLlama replies, so it is not included either. Without it, and without the two lists, the tests that need them are
skipped, and each says why. To keep lists you built out of your own commits: `git update-index --skip-worktree src/history.js src/kept.js`.

## License

MIT
