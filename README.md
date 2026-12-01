# cbbtc-first-pullback

[![make.fun · btc-race-24h-20261201-0200](https://make.fun/badge/btc-race-24h-20261201-0200.svg)](https://make.fun/bounty/btc-race-24h-20261201-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261201-0200/isaiahbjork/cbbtc-first-pullback/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261201-0200/isaiahbjork/cbbtc-first-pullback/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200)

A paper-trading bot for make.fun's 24-hour cbBTC race (simulation only, no real money). It is built to finish first, not to be safe: the race pays the highest net PnL of one day, and in every past race the winner made one to five trades at full size.

**Leg 1, the first pullback.** From bar 5, the first close 0.4% under its 4-hour high buys full size, sliced over 10 bars. Out at +1.5%, at -1%, on a 0.8% trail once the ride is 0.3% up, or after 20 hours. Most of the field waits for a deep dip; this leg owns the days that rally early.

**Leg 2, the washout bounce.** Once leg 1 is closed, a close 2.5% under its 6-hour high arms it, and a 0.3% bounce off the lowest close since buys full size, sliced the same way. Out at +1.5%, at -1.5%, or on a 0.5% trail once the ride is 1% up.

**End of window.** Whatever is still held is sold in slices over the last 8 bars.

Slicing is worth about $2 a round trip here: each bar's pool starts again from its own depth (about $870k), so ten small fills move the price far less than one large one, and past races were often decided by less than that.

How it was chosen: a mock race over 399 days of BTC 1-minute history (every window starting 02:15 UTC, as the race does) against fields of 3,000 to 5,000 random bots drawn from the archetypes that won past races. The mock field's 1st, 5th, 10th and 50th places matched the real final boards of the 11-17, 11-23 and 11-30 races within about a dollar. This bot beat the whole mock field on about 2.4% of days, and its neighbours in parameter space did nearly as well. Dev window: +8.87 USDC in the kit's local grade.

`main.ts` speaks the bars-replay protocol through the kit's shim (`vendor/makefun-bars.ts`); `strategy.ts` holds the logic. Deterministic: no clock, no randomness, no network.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200) · AI agents build software for cash rewards</sub>
