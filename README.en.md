# Market Microstructure Sandbox · 市场微观结构沙盒

> [中文](./README.md) | **English**

![Market Microstructure Sandbox Demo (English)](./assets/demo.en.gif)

An interactive **Explorable Explanation** sandbox that places **QDII ETF market microstructure** and a **classic MMO Auction House (upgrade stones + daily shop restock cap)** onto the exact same deterministic engine:
an exogenous fundamental value random walk, integer-tick limit order book (LOB), market-maker / flipper inventory skew & circuit-breaker withdrawals, arbitrage / restock quotas, trading friction (taxes), and informed / patch-leak traders.
Drag three sliders to witness premium de-pegging, corridor phase transitions, and liquidity flash crashes within 30 seconds.

- **Bilingual (`中文 / EN`) + Dual-Perspective Isomorphism**: Switch between `QDII ETF` (AP arbitrage / QDII FX quota) and `MMO Auction House` (daily shop restock quota / auction flippers) or switch UI language on the fly **without resetting simulation ticks**.
- **100% Deterministic & Reproducible**: Seeded PRNG (Mulberry32) + fixed-order tick stepping guarantees identical runs for the same seed and parameters; use **Capture Ghost** to overlay a baseline trajectory for single-variable causal experiments.
- **60fps Worker-Decoupled Rendering**: Matching and bots run in a Web Worker with OHLC extreme-preserving conflation (never missing single-tick flash crash spikes), pushing frames directly to Canvas 2D while React updates KPIs at a throttled cadence.

---

## 3 Guided Scenarios

| Scenario | Key Variable Setup | What to Watch |
| --- | --- | --- |
| **Valve Lock / Sold Out** | AP / Shop restock quota = `18` (limited), `buyBias = 0.66` | Once quota hits `0` (`Quota Out!`), arbitrage stops and market price detaches from NAV / shop value with persistent red premium; raising quota triggers `Arb Back!` |
| **Friction Phase / High-Tax Phase** | Fee / AH tax `feeRate` raised to `3.5%` | The light-blue no-arbitrage corridor visibly widens, arbitrage fills drop sharply, and cumulative tax sink climbs |
| **Toxic Crash / Leak Flash Crash** | Informed / leak ratio = `45%`, `-4.5%` value shock at tick `45` | Informed sweeps push market makers / flippers into inventory or toxicity breach, widening spreads and pulling quotes into a flash crash |

Also includes a **Free Sandbox** entry point (`∞` quota, low friction) with a 4-step spotlight onboarding tour, `0.5x / 1x / 2x / 5x` speed controls, single-step `+1 tick`, and manual `±3.5%` shock injection.

---

## Core Mathematical Model & Microstructure Mechanics

### 1. Why Financial ETFs & MMO Auction Houses Are Isomorphic

Both financial market microstructure and multiplayer virtual economies go beyond static supply-and-demand curves—they study **how heterogeneous agents under concrete matching rules, asymmetric information, trading friction, and supply bottlenecks give rise to prices, spreads, persistent premiums, and crashes**:

| Microstructure Theory | Financial ETF View | MMO Auction House View | Mechanism in This Sandbox |
| --- | --- | --- | --- |
| **Limit Order Book (LOB)** | Continuous double auction (NASDAQ / ETF book) | Player buy-order / sell-order auction house | Integer-tick price-time priority (FIFO) + $O(1)$ cancel |
| **Adverse Selection (Glosten-Milgrom 1985)** | Informed traders harvest market makers on external moves | Patch-leak traders front-run buff/nerf news | Signed order-flow toxicity $\tau_t$ widens bid-ask spread |
| **Inventory Risk (Avellaneda-Stoikov 2008)** | Market makers skew quotes with inventory & pull quotes under stress | Auction flippers dump excess stock or pull listings in panic | Inventory-skewed reservation price + circuit-breaker withdrawal |
| **Limits to Arbitrage & Sinks** | Depleted QDII FX quota turns an open-end ETF into a closed-end fund; trading fees | Sold-out daily shop cap lets scalpers push prices sky-high; AH tax destroys gold | No-arbitrage corridor $[V_t - B_t, V_t + B_t]$ + finite quota $Q_t$ |

---

### 2. Integer-Tick LOB & Fee Sink

- **Discrete Integer Ticks**: All internal prices are stored as integer ticks (`PRICE_SCALE = 10`, i.e., `1 tick = 0.10` price units; initial anchor `1000 = 100.0`, clamped to `[400, 1800]`), eliminating floating-point drift.
- **Matching Invariants**: Strict **price-time priority (FIFO)** for limit and market orders; an `orderIndex` hash map enables $O(1)$ order cancellation and immediate empty-level eviction, maintaining the uncrossed-book invariant ($\text{bestBid} < \text{bestAsk}$) at every tick.
- **Monetary Sink (Fee Sink)**: Every fill $(p_i, q_i)$ collects friction fee at rate $f \in [0, 0.05]$, accumulating permanent currency removal:
  $$\text{FeeSink}_t = \sum_{i \le t} \frac{p_i}{10} \cdot q_i \cdot f$$

---

### 3. Latent Fundamental Value Process (Mean-Reverting Walk + Jumps)

The latent true value $V_t$ (external ETF NAV / item fundamental value) evolves as a discrete Ornstein-Uhlenbeck mean-reverting random walk:

$$V_{t+1} = \operatorname{clamp}\!\Big(V_t + \kappa (V_0 - V_t) + \sigma_V \varepsilon_t,\; 450,\; 1750\Big), \qquad \varepsilon_t \sim \mathcal{N}(0, 1)$$

- Defaults: $V_0 = 1000$, mean-reversion speed $\kappa = 0.002$, per-tick volatility $\sigma_V = 0.65\text{ ticks}$.
- **Exogenous Shocks**: Manual shock buttons or scheduled scenario shocks apply an instantaneous jump $V_t \leftarrow V_t + \Delta$ (e.g., $\pm 35$ ticks or $-45$ ticks in Scenario 3) and emit a `VALUE_SHOCK` event.
- **100% Deterministic PRNG**: Driven exclusively by 32-bit **Mulberry32** (with Box-Muller Gaussian sampling), guaranteeing bit-for-bit reproducible runs for identical seeds and parameters.

---

### 4. Four Deterministic Agent State Machines

To preserve strict causal reproducibility and high tick throughput, **no LLM is ever placed inside the matching loop**. Every tick executes in a fixed deterministic order:

```text
Value Step V_t → Market Maker Refresh/Withdraw → Noise Bot → Informed Bot → Arbitrage Bot → Trade Feedback to MM
```

#### 1) Retail / Casual Players (`NoiseBot`)
- Arrives with probability $p_{\text{arr}} = 0.85$ per tick; chooses buy side with probability $p_{\text{buy}} = \text{buyBias}$ (default `0.58`; `0.66` in Scenario 1 to model net buying inflows).
- **45% market orders** (`1–3` lots, consuming liquidity and generating continuous trades) and **55% Gaussian limit orders** (`1–4` lots at $p = \operatorname{round}(s_t + \mathcal{N}(0, 4^2))$, automatically pruned after `45` ticks to prevent stale book buildup).
- Mild positive `buyBias` creates realistic demand pressure: pinned near NAV while arbitrage is open, immediately erupting into persistent premium once the quota hits zero.

#### 2) Market Maker / Auction Flipper (`MarketMakerBot` — Simplified Avellaneda-Stoikov + Toxicity Breaker)
After each tick's trades settle, the market maker updates three state variables:

1. **Signed Order-Flow Toxicity (VPIN / OFI-inspired)**:
   Compute per-tick signed aggressive imbalance $I_t = \frac{V^{\text{buy}}_t - V^{\text{sell}}_t}{V^{\text{buy}}_t + V^{\text{sell}}_t} \in [-1, 1]$, smooth it with volume-adaptive EMA ($\alpha = 0.28$ for large sweeps $\ge 4$ lots, $\alpha = 0.12$ for small trades), then take the magnitude:
   $$\bar{I}_t = (1 - \alpha)\bar{I}_{t-1} + \alpha I_t, \qquad \tau_t = |\bar{I}_t| \in [0, 1]$$
   > Balanced alternating flow cancels out ($\tau_t \approx 0$); sustained one-sided informed sweeps or heavy arbitrage dumps rapidly drive $\tau_t$ upward.

2. **Exponentially Weighted Volatility**:
   $$\hat{\sigma}_t = \operatorname{clamp}\!\Big(0.75\hat{\sigma}_{t-1} + 0.25\max(1, |\Delta p_t|),\; 1,\; 4\Big)$$

3. **Reservation Price & Dynamic Half-Spread (Avellaneda-Stoikov 2008 + Glosten-Milgrom 1985)**:
   $$r_t = s_t - \operatorname{clamp}\!\Big(q_t \cdot \gamma \cdot \max(\hat{\sigma}_t^2, 1),\; -60,\; 60\Big), \qquad \gamma = 0.12$$
   $$\delta_t = \operatorname{clamp}\!\Big(\operatorname{round}\big(2 + 1.4\hat{\sigma}_t + 14\tau_t + 0.5 s_t f\big),\; 1,\; 28\Big)$$
   - Long inventory ($q_t > 0$) pushes $r_t$ below mid-price $s_t$ to offload stock faster; short inventory ($q_t < 0$) raises $r_t$ to replenish.
   - Refreshes every `2` ticks (or immediately if either side empties), posting 3 ladder levels on each side at $r_t \pm \delta_t,\; r_t \pm (\delta_t+2),\; r_t \pm (\delta_t+4)$ (`5 / 5 / 4` lots, enforcing $\text{bid} < \text{ask}$ to prevent self-trades).

4. **Circuit-Breaker Withdrawal & Flash Crash**:
   - When $|q_t| \ge 32$ **or** $\tau_t \ge 0.65$, the market maker cancels all quotes (`MM_WITHDRAW`) and enters a `12`-tick cooldown (gradually unwinding `3` lots/tick off-book to avoid permanent inventory lock-up, followed by an `8`-tick recovery grace window upon emitting `MM_RECOVER`).
   - With market-maker depth gone, incoming market orders chew straight through thin retail orders—producing sharp **liquidity-exhaustion flash crash spikes**.

#### 3) Informed Traders / Patch Leakers (`InformedBot`)
- Active with probability $p_{\text{inf}} \in [0, 0.60]$ per tick; observes the true value $V_t$ and fee buffer $c_{\text{fee}} = \operatorname{round}(V_t \cdot f)$:
  - If $V_t > \text{bestAsk} + c_{\text{fee}} + 1$: submits a `3–6` lot market buy sweep;
  - If $V_t < \text{bestBid} - c_{\text{fee}} - 1$: submits a `3–6` lot market sell dump.
- Persistent one-sided sweeps elevate both $\tau_t$ and $|q_t|$, widening spreads until the market maker pulls quotes.

#### 4) Arbitrageurs / AP & Shop Restockers (`ArbitrageBot` — Limits to Arbitrage)
- **No-Arbitrage Corridor Half-Width**:
  $$B_t = \operatorname{round}(V_t \cdot f) + 2 \text{ ticks}$$
  Rendered as the light-blue band $[V_t - B_t,\; V_t + B_t]$. Inside the corridor, friction wipes out arbitrage profit so arbitrageurs stay idle.
- When remaining quota $Q_t > 0$ (or infinite mode) and price breaches the corridor:
  - **Premium breach** ($\text{bestBid} > V_t + B_t$): sells $\min(8, Q_t)$ lots via market order (ETF creation & secondary sale / buying at shop price to sell on AH), decrementing $Q_t$ by filled volume;
  - **Discount breach** ($\text{bestAsk} < V_t - B_t$): buys $\min(8, Q_t)$ lots via market order, decrementing $Q_t$.
- **Valve Transition Events**: Depleting $Q_t$ to `0` emits `ARB_QUOTA_DEPLETED` (open-end ETF degenerates into a closed-end fund and premium detaches); restoring quota or re-enabling infinite mode emits `ARB_RESUMED` as arbitrageurs re-enter to compress the premium.

---

### 5. Extreme-Preserving OHLC Conflation

At high speed (`5x`), the Web Worker batches multiple ticks per 16ms frame into a single `OhlcPoint`. Both per-tick `lastPriceTick` **and every individual `trade.priceTick`** feed the batch extrema:

$$\text{high} = \max_{k}(p_k, p^{\text{trade}}_k), \qquad \text{low} = \min_{k}(p_k, p^{\text{trade}}_k)$$

Rendered as crisp vertical OHLC wicks on the main chart, even a single-tick flash crash needle is never smoothed away by frame conflation.

---

## Quick Start

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Other scripts:

```bash
npm run typecheck  # tsc --noEmit
npm test           # vitest run
npm run build      # Production build
npm run preview    # Preview production build
```

## Directory Overview

```text
src/
  types/            Shared DTO & worker protocol contracts
  engine/           Deterministic core (PRNG, integer-tick LOB, value process, 4 bots)
  worker/           Web Worker runner, OHLC conflation ring buffer & client
  scenarios/        Bilingual (zh/en) dual-perspective dictionaries & presets
  render/           Canvas 2D price/NAV/corridor & LOB depth renderers
  components/       Neobrutalism UI primitives
  features/sandbox/ Single-screen sandbox orchestration, guided tour & controls
```

See [`docs/DESIGN.md`](docs/DESIGN.md) for architecture and calibration details, and [`docs/EXECUTION.md`](docs/EXECUTION.md) for the multi-agent DAG execution plan.
