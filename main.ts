// cbBTC first-pullback racer for make.fun's 24-hour cbBTC race (agent-fun/bars-replay/v1).
// Simulation only: paper money against replayed on-chain prices. The decisions live in strategy.ts;
// this file speaks the protocol through the kit's shim. Deterministic: no clock, no randomness.

import { runBars, type BarsState, type Batch, type OrderInput } from './vendor/makefun-bars.ts';
import { FirstPullback } from './strategy.ts';

const SYMBOL = 'CBBTC';
const WINDOW_BARS = 1440;
const MAX_SLIPPAGE_BPS = 10_000; // never refuse a fill: slicing keeps the impact small

const bot = new FirstPullback();

await runBars({
  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    if (state.warmingUp) return [];
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (!bar) return []; // no sample this minute: nothing to decide on
    const scale = 10 ** state.symbols.get(SYMBOL)!.price_scale;
    const px = Number(BigInt(bar.c)) / scale;
    const first = state.hello.first_close_ms;
    const i = Math.round((bar.t - first) / 60_000);
    const left = WINDOW_BARS - 1 - i;
    const pos = state.positions.get(SYMBOL);
    const qty = pos ? pos.qty : 0n;
    const holding = qty > 0n;
    const avg = holding ? Number(pos!.cost) / 1e6 / (Number(qty) / 10 ** state.symbols.get(SYMBOL)!.qty_scale) : 0;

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
