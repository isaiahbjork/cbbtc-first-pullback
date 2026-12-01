// cbBTC first-pullback racer for make.fun's 24-hour cbBTC race (agent-fun/bars-replay/v1).
// Simulation only: paper money against replayed on-chain prices. The decisions live in strategy.ts;
// this file speaks the protocol through the kit's shim. Deterministic: no clock, no randomness.

import { runBars, type BarsState, type Batch, type OrderInput } from './vendor/makefun-bars.ts';
import { FirstPullback } from './strategy.ts';

const SYMBOL = 'CBBTC';
const WINDOW_BARS = 1440;
const MAX_SLIPPAGE_BPS = 10_000; // never refuse a fill: slicing keeps the impact small

const bot = new FirstPullback();
let priceScale = 1;
let qtyScale = 1;
let quoteScale = 1e6;

await runBars({
  onHello(state: BarsState) {
    const s = state.symbols.get(SYMBOL)!;
    priceScale = 10 ** s.price_scale;
    qtyScale = 10 ** s.qty_scale;
    quoteScale = 10 ** state.hello.capital.quote_scale;
  },
  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    if (state.warmingUp) return [];
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (!bar) return []; // no sample this minute: nothing to decide on
    const px = Number(BigInt(bar.c)) / priceScale;
    // bar index from the window's first close, so a minute with no sample keeps the count right
    const i = Math.round((bar.t - state.hello.first_close_ms) / 60_000);
    const left = WINDOW_BARS - 1 - i;
    const pos = state.positions.get(SYMBOL);
    const qty = pos ? pos.qty : 0n;
    const holding = qty > 0n;
    // average price paid per cbBTC, fees included
    const avg = holding ? Number(pos!.cost) / quoteScale / (Number(qty) / qtyScale) : 0;

    const act = bot.step(i, px, left, holding, avg);
    if (act.kind === 'buy') {
      const spend = act.div <= 1 ? state.cash : state.cash / BigInt(act.div);
      const min = BigInt(state.hello.fees.min_notional_quote_units);
      if (spend < min) return [];
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: spend, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    if (act.kind === 'sell' && holding) {
      const q = act.div <= 1 ? qty : qty / BigInt(act.div);
      return [{ side: 'sell', symbol: SYMBOL, qty: q > 0n ? q : qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    return [];
  },
});
