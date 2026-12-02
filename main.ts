// Dip-grid scalper for cbBTC (CBBTC/USDC) on bars-replay/v1.
// Buys $100 legs when the close dips 8 bps under the trailing 120-bar high,
// sells each leg when the close rises 22 bps above its own fill price.
// One order per bar at most. Deterministic: no clock, no randomness,
// no environment reads — every decision is a pure function of the bars.
import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const LEG_USDC = 100_000_000n; // $100 in quote units (USDC, 6 decimals)
const DIP_BPS = 8n; // buy when close is this far under the trailing high
const TAKE_BPS = 22n; // sell a leg when close is this far over its fill price
const MAX_LEGS = 8; // at most $800 deployed of the $1,000 start
const ANCHOR_BARS = 120; // trailing window for the high anchor
const MIN_HISTORY = 10; // closes seen before the first buy
const MAX_SLIPPAGE_BPS = 100; // fills must land within 1% of the latest close

interface Leg {
  id: string; // buy order client_id, so fills can be matched to legs
  qty: bigint; // asset units at the symbol's qty_scale
  price: bigint; // fill price, raw price units (same scale as bar closes)
}

const closes: bigint[] = [];
const legs: Leg[] = [];
const sellForLeg = new Map<string, string>(); // sell client_id -> leg id
let orderNo = 0;

function nextId(): string {
  orderNo += 1;
  return `g${orderNo}`;
}

// Fold the previous batch's fills into the leg book. Buys open legs at their
// fill price; sells close the leg their client_id was sent for. Harness
// closes (client ids starting with '_') are never ours.
function applyFills(batch: Batch): void {
  for (const f of batch.fills) {
    if (f.status !== 'filled') continue;
    if (f.client_id.startsWith('_')) continue;
    if (f.side === 'buy') {
      legs.push({ id: f.client_id, qty: BigInt(f.qty), price: BigInt(f.price) });
    } else {
      const legId = sellForLeg.get(f.client_id);
      sellForLeg.delete(f.client_id);
      const i = legs.findIndex((l) => l.id === legId);
      if (i >= 0) legs.splice(i, 1);
    }
  }
}

function anchor(): bigint {
  let a = 0n;
  for (const c of closes) if (c > a) a = c;
  return a;
}

function onBatch(state: BarsState, batch: Batch): OrderInput[] {
  applyFills(batch);
  if (state.warmingUp) return [];
  const bar = batch.bars.find((b) => b.symbol === SYMBOL);
  if (bar === undefined) return [];
  const close = BigInt(bar.c);
  closes.push(close);
  if (closes.length > ANCHOR_BARS) closes.shift();
  if (closes.length < MIN_HISTORY) return [];

  // Sell first: the oldest leg that reached its take-profit target.
  for (const leg of legs) {
    if (close * 10000n >= leg.price * (10000n + TAKE_BPS)) {
      const id = nextId();
      sellForLeg.set(id, leg.id);
      return [{ side: 'sell', symbol: SYMBOL, qty: leg.qty, max_slippage_bps: MAX_SLIPPAGE_BPS, client_id: id }];
    }
  }

  // Buy one dip leg: close 8 bps under the trailing high, cash on hand.
  if (legs.length < MAX_LEGS && state.cash >= LEG_USDC) {
    const a = anchor();
    if (a > 0n && close * 10000n <= a * (10000n - DIP_BPS)) {
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: LEG_USDC, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
  }
  return [];
}

await runBars({ onBatch });
