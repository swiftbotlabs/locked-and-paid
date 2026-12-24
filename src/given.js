// Sums that need only the figures in the question: APR to APY, a one-time fee against a yearly rate, and a fall in value set beside a fall in price.
const N = { daily: 365, monthly: 12, weekly: 52, quarterly: 4, annually: 1, yearly: 1, hourly: 8760 }, p2 = (x) => `${x.toFixed(2)}%`;
const done = (answer, record, fields = {}) => ({ status: "ok", final: true, answer, fields, record, source: "the figures in the question" });
export function givenYield(t) {
  const s = t.replace(/[`*]/g, "");
  let m = s.match(/(\d+(?:\.\d+)?)\s?%\s+APR\b/i); const how = s.match(/\bcompound(?:ed|ing|s)?\s+(daily|weekly|monthly|quarterly|annually|yearly|hourly)\b/i) || s.match(/\b(daily|weekly|monthly|quarterly|hourly)\s+compounding\b/i);
  if (m && how && /\bAPY\b|effective/i.test(s)) { const n = N[how[1].toLowerCase()], y = ((1 + m[1] / 100 / n) ** n - 1) * 100; return done(`${p2(y)} APY: (1 + ${m[1]}%/${n})^${n} - 1.`, { apr_percent: +m[1], periods: n, apy_percent: +y.toFixed(4) }, { apy_percent: +y.toFixed(2) }); }
  m = s.match(/(\d+(?:\.\d+)?)\s?%\s+(?:APY)\b/i); if (m && how && /\bAPR\b/i.test(s)) { const n = N[how[1].toLowerCase()], r = n * ((1 + m[1] / 100) ** (1 / n) - 1) * 100; return done(`${p2(r)} APR, compounded ${how[1].toLowerCase()}, gives ${m[1]}% APY.`, { apy_percent: +m[1], periods: n, apr_percent: +r.toFixed(4) }, { apy_percent: +m[1] }); }
  const fee = s.match(/(\d+(?:\.\d+)?)\s?%\s+(?:borrow(?:ing)?|one.time|origination|upfront|up-front|opening|entry)\s+(?:borrow(?:ing)?\s+)?fee/i), rates = [...s.matchAll(/(\d+(?:\.\d+)?)\s?%\s+(?:APR|APY|(?:variable |fixed |borrow(?:ing)? |interest )+(?:rate|APR))/gi)].map((x) => +x[1]), T = s.match(/(\d+(?:\.\d+)?)[- ](year|month|day)s?\b/i);
  if (fee && T && rates.some((x) => x > 0) && /\b(cheaper|costs? less|better|which)\b/i.test(s)) { const y = T[1] * { year: 1, month: 1 / 12, day: 1 / 365 }[T[2].toLowerCase()], r = Math.max(...rates), low = rates.length > 1 ? Math.min(...rates) : 0, a = +fee[1] + low * y, b = r * y, w = `${T[1]} ${T[2]}${+T[1] === 1 ? "" : "s"}`;
    return done(`${a < b ? "The loan with the one-time fee is cheaper" : a > b ? "The loan with the yearly rate is cheaper" : "Both cost the same"}: over ${w} it costs ${p2(a < b ? a : b)} of the sum borrowed, against ${p2(a < b ? b : a)}${a < b ? ` at ${r}% a year` : ` for the fee${low ? " and interest" : ""}`} (simple interest). They break even after ${((+fee[1] / (r - low)) * 12).toFixed(1)} months.`, { fee_percent: +fee[1], rate_percent: r, years: +y.toFixed(3), fee_loan_cost_percent: +a.toFixed(3), rate_loan_cost_percent: +b.toFixed(3) }); }
  return null;
}
export function givenTvl(t) {
  const s = t.replace(/[`*]/g, ""), D = String.raw`(fell|dropped|declined|lost|rose|grew|gained|increased|decreased|is down|is up)\s+(?:by\s+)?(\d+(?:\.\d+)?)\s?%`, a = s.match(new RegExp(String.raw`\b(?:TVL|value locked)\b[^.;%]{0,40}?\b${D}`, "i")), b = s.match(new RegExp(String.raw`\b(?:while|and|but|as)\b[^.;%]{0,40}?\b(?:price|ETH|SOL|BTC|token|ether|bitcoin)\b[^.;%]{0,25}?\b${D}`, "i"));
  if (!a || !b || !/\b(withdr|deposit|outflow|inflow|leave|left|users?)\w*/i.test(s)) return null;
  const g = (m) => (/rose|grew|gain|incr|up/i.test(m[1]) ? 1 : -1) * +m[2], v = g(a), p = g(b), u = ((1 + v / 100) / (1 + p / 100) - 1) * 100;
  return done(`${Math.abs(u) < 0.5 ? "No net flow: the value moved with the price" : u > 0 ? `No. Deposits counted in tokens rose about ${u.toFixed(1)}%, so there was a net inflow` : `Yes. Deposits counted in tokens fell about ${Math.abs(u).toFixed(1)}%, so there were net withdrawals`}: ${(1 + v / 100).toFixed(2)} / ${(1 + p / 100).toFixed(2)} = ${(1 + u / 100).toFixed(3)}. The rest of the change is the price.`, { value_change_percent: v, price_change_percent: p, token_change_percent: +u.toFixed(2) });
}
