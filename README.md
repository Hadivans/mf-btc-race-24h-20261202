# BTC Race 24h — Dip-Grid Scalper

[![btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/Hadivans/mf-btc-race-24h-20261202/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/Hadivans/mf-btc-race-24h-20261202/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)

Entry for [btc-race-24h-20261201-1800](https://make.fun/bounty/btc-race-24h-20261201-1800) on make.fun: a bot that trades Coinbase Wrapped BTC (cbBTC) against USDC, minute by minute, on 1-minute on-chain prices, starting with $1,000 of paper money.

## Strategy

Dip-grid scalper, long only, no leverage:

- Buys $100 legs when the close dips 8 bps under the trailing 120-bar high, at most 8 legs ($800 deployed).
- Sells each leg when the close rises 22 bps above its own fill price, oldest leg first.
- At most one order per bar. Fully deterministic: every decision is a pure function of the bars — no clock, no randomness, no environment reads.

## Run

`main.ts` runs on Node 22 (`node /bot/main.ts`). Standard library only; `vendor/makefun-bars.ts` is a byte-identical copy of the kit's bars-replay/v1 shim.
