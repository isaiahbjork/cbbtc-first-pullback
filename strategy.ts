// cbBTC first-pullback racer: the decision logic, free of the wire protocol.
//
// Leg 1 (first pullback): from bar 5, the first close 0.4% under its 4-hour high buys full size,
// sliced over 10 bars. It leaves on +1.5% (take profit), -1% (stop), a 0.8% trail once the ride
// is 0.3% up, or after 20 hours.
// Leg 2 (washout bounce): once leg 1 is closed, a close 2.5% under its 6-hour high arms it, and a
// 0.3% bounce off the lowest close since buys full size, sliced the same way. It leaves on +1.5%,
// -1.5%, or a 0.5% trail once the ride is 1% up.
// Whatever is still held when 8 bars are left is sold in slices over those bars.
//
// Gains are measured against the average price paid, fees included (the position's cost / qty).

export interface Leg { H: number; x: number; b: number; tp: number; sl: number; ta: number; tr: number; T: number; n: number }
export interface Params { leg1: Leg; leg2: Leg; k: number; w: number; e: number }

export const PARAMS: Params = {
  leg1: { H: 240, x: 0.004, b: 0, tp: 0.015, sl: 0.01, ta: 0.003, tr: 0.008, T: 1200, n: 1 },
  leg2: { H: 360, x: 0.025, b: 0.003, tp: 0.015, sl: 0.015, ta: 0.01, tr: 0.005, T: 0, n: 1 },
  k: 10, // slices per entry and per exit
  w: 5, // first bar an entry may start
  e: 8, // bars before the end at which a held position starts its sliced exit
};

/** What to send on this bar: spend cash / div, or sell qty / div (div 1 = everything left). */
export type Action = { kind: 'none' } | { kind: 'buy'; div: number } | { kind: 'sell'; div: number };

export class FirstPullback {
  private closes: number[] = [];
  private leg = 1;
  private legEntries = 0;
  private armed = false;
  private armLow = Infinity;
  private peak = 0;
  private held = 0;
  private buyLeft = 0;
  private sellLeft = 0;

  private readonly p: Params;

  constructor(p: Params = PARAMS) {
    this.p = p;
  }

  /** Highest close of the last H bars, bar i included. */
  private high(i: number, H: number): number {
    let m = -Infinity;
    for (let j = Math.max(0, i - H + 1); j <= i; j++) if (this.closes[j] > m) m = this.closes[j];
    return m;
  }

  /**
   * Bar i (0 = the window's first close) closed at px; `left` batches come after this one;
   * `holding` and `avg` describe the position after this bar's fills.
   */
  step(i: number, px: number, left: number, holding: boolean, avg: number): Action {
    const p = this.p;
    while (this.closes.length < i) this.closes.push(this.closes.length ? this.closes[this.closes.length - 1] : px);
    this.closes[i] = px;
    if (left <= 0) return { kind: 'none' };

    if (holding || this.buyLeft > 0) {
      this.held++;
      if (px > this.peak) this.peak = px;
    }
    // a sliced exit in progress
    if (this.sellLeft > 0) {
      const div = this.sellLeft;
      this.sellLeft--;
      return { kind: 'sell', div };
    }
    let buy: Action = { kind: 'none' };
    if (this.buyLeft > 0) {
      buy = { kind: 'buy', div: this.buyLeft };
      this.buyLeft--;
    }
    const q = this.leg === 1 ? p.leg1 : p.leg2;
    // exits
    if (holding) {
      const g = px / avg - 1;
      const out =
        (p.e > 0 && left <= p.e) ||
        (q.tp > 0 && g >= q.tp) ||
        (q.sl > 0 && g <= -q.sl) ||
        (q.tr > 0 && (q.ta === 0 || this.peak / avg - 1 >= q.ta) && px <= this.peak * (1 - q.tr)) ||
        (q.T > 0 && this.held >= q.T);
      if (out) {
        this.buyLeft = 0;
        const k = Math.max(1, Math.min(p.k, Math.max(1, left)));
        this.sellLeft = k - 1;
        this.armed = false;
        this.armLow = Infinity;
        return { kind: 'sell', div: k };
      }
      return buy;
    }
    if (buy.kind !== 'none') return buy;
    // entries, only when flat
    if (this.leg === 1 && this.legEntries >= p.leg1.n) {
      this.leg = 2;
      this.legEntries = 0;
      this.armed = false;
      this.armLow = Infinity;
    }
    const L = this.leg === 1 ? p.leg1 : p.leg2;
    if (this.legEntries >= L.n || i < p.w) return { kind: 'none' };
    if (p.e > 0 && left <= p.e + p.k) return { kind: 'none' };
    const hi = this.high(i, L.H);
    let go = false;
    if (!this.armed && px <= hi * (1 - L.x)) {
      this.armed = true;
      this.armLow = px;
    }
    if (this.armed) {
      if (px < this.armLow) this.armLow = px;
      if (L.b === 0 || px >= this.armLow * (1 + L.b)) go = true;
      if (this.leg === 1 && px > hi * (1 - L.x * 0.3)) {
        this.armed = false;
        this.armLow = Infinity;
      }
    }
    if (!go) return { kind: 'none' };
    this.legEntries++;
    this.peak = px;
    this.held = 0;
    this.armed = false;
    this.armLow = Infinity;
    const k = Math.max(1, p.k);
    this.buyLeft = k - 1;
    return { kind: 'buy', div: k };
  }
}
