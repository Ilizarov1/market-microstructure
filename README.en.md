# Market Microstructure Sandbox · 市场微观结构沙盒

> [中文](./README.md) | **English**

![Market Microstructure Sandbox Demo (English)](./assets/demo.en.gif)

An interactive **Explorable Explanation** sandbox that places **QDII ETF market microstructure** and a **classic MMO Auction House (upgrade stones + daily shop restock cap)** onto the exact same deterministic engine:
an exogenous fundamental value random walk, integer-tick limit order book (LOB), market-maker / flipper inventory skew & circuit-breaker withdrawals, arbitrage / restock quotas, trading friction (taxes), and informed / patch-leak traders.
Drag three sliders to witness premium de-pegging, corridor phase transitions, and liquidity flash crashes within 30 seconds.

- **Bilingual (`中文 / EN`) + Dual-Perspective Isomorphism**: Switch between `QDII ETF` (AP arbitrage / QDII FX quota) and `MMO Auction House` (daily shop restock quota / auction flippers) or switch UI language on the fly **without resetting simulation ticks**.
- **100% Deterministic & Reproducible**: Seeded PRNG (Mulberry32) + fixed-order tick stepping guarantees identical runs for the same seed and parameters; use **Capture Ghost** to overlay a baseline trajectory for single-variable causal experiments.
- **60fps Worker-Decoupled Rendering**: Matching and bots run in a Web Worker with OHLC extreme-preserving conflation (never missing single-tick flash crash spikes), pushing frames directly to Canvas 2D while React updates KPIs at a throttled cadence.
- **Zero Backend, Zero LLM Cost**: Pure static bundle ready for GitHub Pages.

## 3 Guided Scenarios

| Scenario | Key Variable | What to Watch |
| --- | --- | --- |
| **Valve Lock / Sold Out** | AP / Shop restock quota = `18` (limited) | Once quota hits `0`, arbitrage stops and market price detaches from NAV / shop value with persistent red premium |
| **Friction Phase / High-Tax Phase** | Fee / AH tax raised to `3.5%` | The light-blue no-arbitrage corridor visibly widens, arbitrage fills drop, and cumulative tax sink climbs |
| **Toxic Crash / Leak Flash Crash** | Informed / leak ratio = `45%`, `-4.5%` value shock at tick 45 | Informed sweeps push market makers / flippers into inventory or toxicity breach, pulling quotes and triggering a flash crash |

Also includes a **Free Sandbox** entry point (`∞` quota, low friction) with a 4-step spotlight onboarding tour, `0.5x / 1x / 2x / 5x` speed controls, single-step `+1 tick`, and manual `±3.5%` shock injection.

## Local Development

Requires Node.js 20+.

```bash
cd market-microstructure
npm install

npm run dev        # Start Vite dev server
npm run typecheck  # tsc --noEmit
npm test           # vitest run (engine / scenarios / render / UI / conflation)
npm run build      # Typecheck + vite build -> dist/
npm run preview    # Preview production bundle locally
```

## Deploy to GitHub Pages

`vite.config.ts` sets `base: './'`, so every asset inside `dist/` uses relative `./assets/...` paths and can be hosted under any subpath without extra base configuration:

```bash
npm run build
npx gh-pages -d dist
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

See [`docs/DESIGN.md`](docs/DESIGN.md) for architecture and math calibration details, and [`docs/EXECUTION.md`](docs/EXECUTION.md) for the multi-agent DAG execution plan.
