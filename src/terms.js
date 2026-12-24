// What the words of this subject mean, for questions that name nothing to look up.
export const TERMS = [
  ["(?:TVL|total value locked)(?: \\(TVL\\))?", "Total value locked (TVL) is the dollar value of all assets deposited in a protocol's contracts, or in all protocols on a chain. It moves with deposits and withdrawals and also with token prices.", true],
  ["APY", "APY is the yearly return with compounding included: (1 + APR/n) to the power n, minus 1, where n is the number of times a year the interest is added."],
  ["(?:APR) (?:and|vs\\.?|versus|or) (?:APY)|(?:APY) (?:and|vs\\.?|versus|or) (?:APR)", "APR is the simple yearly rate without compounding. APY includes it: APY = (1 + APR/n)^n - 1, where n is the number of compounding periods a year. At 10% APR compounded daily, the APY is 10.52%."],
  ["(?:base (?:APY|yield)) (?:and|vs\\.?|versus|or) (?:reward (?:APY|yield))|(?:reward (?:APY|yield)) (?:and|vs\\.?|versus|or) (?:base (?:APY|yield))", "Base yield comes from the pool's own business, such as lending interest or trading fees. Reward yield is paid in extra tokens on top, and it falls when the token's price or the programme falls."],
  ["impermanent loss", "Impermanent loss is the shortfall of a liquidity position against simply holding the two tokens, once their prices move apart. If one token doubles against the other in a 50/50 pool, it is about 5.7%. It disappears if the price ratio returns."],
  ["(?:TVL) (?:and|vs\\.?|versus|or) (?:market cap(?:itali[sz]ation)?)|(?:market cap(?:itali[sz]ation)?) (?:and|vs\\.?|versus|or) (?:TVL)", "TVL is the value of assets deposited in a protocol. Market cap is the value of the protocol's own token: price times circulating supply. One measures use, the other what the market pays for the token.", true],
  ["liquid staking", "Liquid staking gives a token, such as stETH, in exchange for staked coins. The coins earn staking rewards while the token can still be traded or used elsewhere."],
];
