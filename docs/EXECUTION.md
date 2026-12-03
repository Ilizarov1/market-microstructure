# 市场微观结构 × 游戏虚拟经济交互沙盒 — 执行文档（多 Agent DAG 版）

> 对应设计文档：[DESIGN.md](file:///D:/dev/fast-demo/market-microstructure/docs/DESIGN.md)  
> 工作目录：`D:\dev\fast-demo\market-microstructure\`  
> 调度原则：**严格按 DAG 依赖推进 → 同波次任务文件所有权 100% 互不相交 → 每个实现任务 `T{k}` 必须通过独立验收任务 `V{k}` 后，方可单独提交该任务影响的文件**。

---

## 1. 全局 DAG 任务图与并行波次

### 1.1 任务依赖 DAG

```mermaid
flowchart TD
    T0["T0: 工程脚手架与 Neobrutalism 样式底座"] --> V0{"V0: 脚手架验收"}
    V0 --> T1["T1: M1 共享数据契约层 src/types"]
    T1 --> V1{"V1: 契约类型验收"}

    %% Wave 1: 4 条并行泳道，文件集完全互不相交
    V1 --> T2["T2: M2a PRNG + 整数Tick订单簿 LOB"]
    V1 --> T4["T4: M4 双视角词典与3个实验剧本"]
    V1 --> T5["T5: M5 Canvas 2D 双图渲染内核"]
    V1 --> T6["T6: M6 Neobrutalism 基础组件库"]

    T2 --> V2{"V2: LOB与PRNG验收"}
    T4 --> V4{"V4: 词典与剧本验收"}
    T5 --> V5{"V5: Canvas渲染验收"}
    T6 --> V6{"V6: UI组件库验收"}

    %% Wave 2: 引擎核心 Bot 与仿真主循环
    V2 --> T3["T3: M2b 四类Bot + 价值过程 + Simulation"]
    T3 --> V3{"V3: 微观机制与确定性验收"}

    %% Wave 3: Worker 线程桥接与极值聚合
    V3 --> T7["T7: M3 Conflation极值缓冲 + Web Worker"]
    T7 --> V7{"V7: Worker聚合与通信验收"}

    %% Wave 4: React 实验台两条并行子泳道
    V4 --> T8["T8: M7a useSimulation + 顶栏/KPI/播报条"]
    V6 --> T8
    V7 --> T8
    T8 --> V8{"V8: 状态编排与顶栏KPI验收"}

    V4 --> T9["T9: M7b 画布包装 + 控制坞 + 剧本卡片"]
    V5 --> T9
    V6 --> T9
    T9 --> V9{"V9: 交互面板与画布集成验收"}

    %% Wave 5: 总装与端到端全链路验收
    V8 --> T10["T10: M7c SandboxPage + App总装 + README"]
    V9 --> T10
    T10 --> V10{"V10: 全链路与静态部署终验"}
```

### 1.2 多 Agent 并行调度波次表

| 波次 | 可并行执行的任务 | 前置完成条件 | 写文件冲突检测 |
| --- | --- | --- | --- |
| **Wave 0** | `T0` → `V0` → `T1` → `V1` | 无 | 串行基础底座 |
| **Wave 1** | **`T2`、`T4`、`T5`、`T6`**（4 路并行） | `V1` 通过 | 分别独占 `src/engine/`、`src/scenarios/`、`src/render/`、`src/components/neobrutalism/`，零交集 |
| **Wave 2** | `T3` → `V3`（可与尚未完成的 Wave 1 支线并行） | `V2` 通过 | 独占 `src/engine/{valueProcess,bots,simulation,index}.ts` |
| **Wave 3** | `T7` → `V7`（可与 `T9` 并行） | `V3` 通过 | 独占 `src/worker/` |
| **Wave 4** | **`T8`、`T9`**（2 路并行） | `T8` 需 `V4,V6,V7`；`T9` 需 `V4,V5,V6` | `T8` 与 `T9` 在 `src/features/sandbox/` 下文件名完全不重合 |
| **Wave 5** | `T10` → `V10` | `V8,V9` 通过 | 总装入口与项目文档 |

---

## 2. 通用单任务提交与多 Agent 协作铁律

1. **禁止跨界修改**：任何 Agent 只能创建或修改当前任务 `影响文件` 列表中声明的文件；若发现契约缺口，必须上报协调者修订 `T1`，不得私自改动其他模块文件。
2. **先验收后提交**：必须由独立验收任务 `V{k}` 执行全部命令与断言并记录通过证据后，才可执行提交。
3. **精准按文件暂存提交（绝不使用 `git add -A` 或 `git add .`）**：
   - 每个任务验收通过后，仅 `git add` 该任务列出的精确文件路径，并创建 1 个原子 commit。
   - 若多 Agent 在独立 Git worktree 并行开发，各自在分支提交后按 DAG 顺序合并至主分支；若共享工作区，则提交动作必须串行排队且严格按文件路径 `git add`。
   - 首次提交前若本地仓库未设置 `user.name` / `user.email`，须先按用户确认的 Git 身份配置好局部或全局 config。

---

## 3. 任务拆解、详细规格与独立验收清单

---

### Task `T0`：工程脚手架与 Neobrutalism 样式底座

- **前置依赖**：无
- **影响文件（新建）**：
  - `market-microstructure/package.json`
  - `market-microstructure/tsconfig.json`
  - `market-microstructure/vite.config.ts`
  - `market-microstructure/vitest.config.ts`
  - `market-microstructure/index.html`
  - `market-microstructure/src/styles/neobrutalism.css`
  - `market-microstructure/src/lib/cn.ts`
  - `market-microstructure/.gitignore`

#### 执行细节
1. **`package.json`**：
   - 依赖：`react`, `react-dom`, `clsx`, `tailwind-merge`, `lucide-react`。
   - 开发依赖：`typescript`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `@types/react`, `@types/react-dom`。
   - Scripts：
     - `"dev": "vite"`
     - `"build": "tsc --noEmit && vite build"`
     - `"preview": "vite preview"`
     - `"test": "vitest run"`
     - `"typecheck": "tsc --noEmit"`
2. **`vite.config.ts`**：
   - 使用 `@vitejs/plugin-react` 与 `@tailwindcss/vite`。
   - 显式配置 `base: './'`（确保 GitHub Pages 任意子路径静态部署正常）。
   - 配置 `worker: { format: 'es' }`。
   - 配置路径别名 `@ -> ./src`。
3. **`tsconfig.json`**：
   - `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `jsx: "react-jsx"`, `moduleResolution: "bundler"`, `paths: { "@/*": ["./src/*"] }`。
4. **`vitest.config.ts`**：
   - 默认 `environment: 'node'`，配合文件顶部 `@vitest-environment jsdom` 注解给 UI 测试使用，保证 `src/engine` 在纯 Node 环境运行；配置与 `vite.config.ts` 一致的 `@` 别名。
5. **`src/styles/neobrutalism.css`**：
   - 引入 `@import "tailwindcss";` 并按 [DESIGN.md §5.1](file:///D:/dev/fast-demo/market-microstructure/docs/DESIGN.md) 完整定义 `:root` 变量（`--background`, `--secondary-background`, `--foreground`, `--main`, `--main-foreground`, `--accent-blue`, `--accent-green`, `--accent-red`, `--accent-violet`, `--border`, `--ring`, `--radius-base`, `--box-shadow-x`, `--box-shadow-y`, `--shadow`）及 `@theme inline` 映射（`--color-bg`, `--color-secondary-background`, `--color-foreground`, `--color-main`, `--color-main-foreground`, `--color-border`, `--color-ring`, `--color-accent-blue`, `--color-accent-green`, `--color-accent-red`, `--color-accent-violet`, `--shadow-shadow`, `--radius-base`, `--spacing-boxShadowX`, `--spacing-boxShadowY`）。
   - 提供 Neobrutalism 自定义 `<input type="range">` 滑块样式类 `.nb-slider`（粗黑轨道边框 + 方形高对比度滑块手柄 + 硬阴影），确保跨浏览器一致质感。
6. **`src/lib/cn.ts`**：
   - 导出函数 `export function cn(...inputs: ClassValue[]): string`，内部调用 `twMerge(clsx(inputs))`。
7. **`index.html`**：
   - 标题 `市场微观结构 × 游戏虚拟经济 | 交互沙盒`，挂载 `#root`，引用 `/src/main.tsx`。

#### 独立验收任务 `V0`
- **验收步骤**：
  1. 在 `market-microstructure/` 下执行 `npm install`，退出码为 `0`。
  2. 检查 `vite.config.ts` 包含 `base: './'` 与 `@tailwindcss/vite`。
  3. 检查 `src/styles/neobrutalism.css` 包含所有 15 个 CSS 变量和 `@theme inline` 映射。
  4. 执行 `npx tsc --noEmit`（允许因 `src/main.tsx` 尚未创建时仅校验已存在文件，或检查 `src/lib/cn.ts` 零报错）。
- **独立提交**：
  - 仅暂存 `T0` 声明的 8 个文件（含 `package-lock.json` 若生成），提交信息：`chore(market-microstructure): scaffold vite react tailwind neobrutalism base`。

---

### Task `T1`：M1 共享数据契约层（`src/types/`）

- **前置依赖**：`V0`
- **影响文件（新建）**：
  - `market-microstructure/src/types/simulation.ts`
  - `market-microstructure/src/types/worker.ts`
  - `market-microstructure/src/types/scenario.ts`
  - `market-microstructure/src/types/index.ts`

#### 执行细节
严格导出以下常量与 TypeScript 类型（零业务逻辑、零第三方库依赖）：

1. **`src/types/simulation.ts`**：
   ```ts
   export const PRICE_SCALE = 10;          // 10 ticks = 1.00 price unit (1 tick = 0.10)
   export const INITIAL_PRICE_TICK = 1000; // 100.0
   export const MIN_PRICE_TICK = 400;      // 40.0
   export const MAX_PRICE_TICK = 1800;     // 180.0

   export type Side = 'BUY' | 'SELL';
   export type BotKind = 'NOISE' | 'MARKET_MAKER' | 'INFORMED' | 'ARBITRAGE';

   export interface Order {
     id: number;
     side: Side;
     priceTick: number;
     qty: number;
     remainingQty: number;
     owner: BotKind;
     createdTick: number;
   }

   export interface Trade {
     id: number;
     tick: number;
     priceTick: number;
     qty: number;
     aggressorSide: Side;
     buyer: BotKind;
     seller: BotKind;
     feeAmount: number;
   }

   export interface BookLevel {
     priceTick: number;
     totalQty: number;
     mmQty: number;
     otherQty: number;
   }

   export interface BookSnapshot {
     bids: BookLevel[];          // 按 priceTick 降序，最多前 15 档
     asks: BookLevel[];          // 按 priceTick 升序，最多前 15 档
     bestBidTick: number | null;
     bestAskTick: number | null;
     midTick: number;
     spreadTicks: number;
   }

   export type MarketEventKind =
     | 'ARB_QUOTA_DEPLETED'
     | 'ARB_EXECUTED'
     | 'MM_WITHDRAW'
     | 'MM_RECOVER'
     | 'VALUE_SHOCK'
     | 'LIQUIDITY_EXHAUSTED';

   export interface MarketEvent {
     id: number;
     tick: number;
     kind: MarketEventKind;
     priceTick: number;
     navTick: number;
     deltaTicks?: number;
   }

   export interface SimulationParams {
     arbValve: number;        // 0..100（有限模式下的初始套利额度）
     arbInfinite: boolean;    // true 表示套利额度无限
     feeRate: number;         // 0..0.05（0% ~ 5% 交易摩擦/税）
     informedRatio: number;   // 0..0.60（知情交易者每 tick 活跃概率）
     buyBias: number;         // 0.35..0.75（散户买盘偏置，默认 0.58）
     seed: number;            // 整数随机种子
     ticksPerSecond: number;  // 基准 1x 速率，默认 30
   }

   export interface SimulationMetrics {
     tick: number;
     lastPriceTick: number;
     midTick: number;
     navTick: number;
     premiumPct: number;         // (lastPriceTick - navTick) / navTick * 100
     spreadTicks: number;
     mmInventory: number;
     mmMaxInventory: number;
     mmWithdrawn: boolean;
     mmToxicity: number;         // 0..1
     arbQuotaRemaining: number;
     arbQuotaMax: number;
     arbInfinite: boolean;
     arbBandTicks: number;       // 无套利走廊半宽（ticks）
     cumulativeVolume: number;
     cumulativeFeeSink: number;
     tradeCount: number;
     arbTradeCount: number;
   }

   export interface TickResult {
     tick: number;
     metrics: SimulationMetrics;
     trades: Trade[];
     events: MarketEvent[];
     book: BookSnapshot;
   }
   ```

2. **`src/types/worker.ts`**：
   ```ts
   import type {
     BookSnapshot,
     MarketEvent,
     Side,
     SimulationMetrics,
     SimulationParams,
   } from './simulation';

   export type SpeedMultiplier = 1 | 2 | 5;

   export interface OhlcPoint {
     tickStart: number;
     tickEnd: number;
     openTick: number;
     highTick: number;
     lowTick: number;
     closeTick: number;
     navTick: number;
     arbBandTicks: number;
     volume: number;
   }

   export interface TradePulse {
     side: Side;
     priceTick: number;
     qty: number;
     tick: number;
   }

   export interface RenderFrame {
     metrics: SimulationMetrics;
     book: BookSnapshot;
     series: OhlcPoint[];
     recentEvents: MarketEvent[];
     lastTradePulse: TradePulse | null;
     running: boolean;
     speedMultiplier: SpeedMultiplier;
   }

   export interface GhostSeries {
     seed: number;
     label: string;
     points: Array<{ tick: number; closeTick: number }>;
   }

   export type WorkerCommand =
     | { type: 'INIT'; params: SimulationParams; maxHistory?: number }
     | { type: 'START' }
     | { type: 'PAUSE' }
     | { type: 'RESET'; params?: Partial<SimulationParams> }
     | { type: 'UPDATE_PARAMS'; params: Partial<SimulationParams> }
     | { type: 'SET_SPEED'; speedMultiplier: SpeedMultiplier }
     | { type: 'INJECT_SHOCK'; deltaTicks: number }
     | { type: 'STEP_ONCE' };

   export type WorkerResponse =
     | { type: 'FRAME'; frame: RenderFrame }
     | { type: 'ERROR'; message: string };
   ```

3. **`src/types/scenario.ts`**：
   ```ts
   import type { MarketEventKind, SimulationParams } from './simulation';

   export type PerspectiveId = 'finance' | 'game';
   export type ScenarioId = 'valve_lock' | 'friction_phase' | 'toxic_crash' | 'free_sandbox';

   export interface PerspectiveCopy {
     id: PerspectiveId;
     switchLabel: string;
     appTitle: string;
     appSubtitle: string;
     priceSeriesLabel: string;
     navSeriesLabel: string;
     corridorLabel: string;
     ghostLabel: string;
     orderBookTitle: string;
     bidLabel: string;
     askLabel: string;
     mmLegend: string;
     otherLegend: string;
     kpi: {
       premium: string;
       spread: string;
       inventory: string;
       arbValve: string;
       feeSink: string;
     };
     sliders: {
       arbValve: { label: string; hint: string; infiniteText: string; lockedText: string };
       feeRate: { label: string; hint: string };
       informedRatio: { label: string; hint: string };
     };
     actions: {
       shockUp: string;
       shockDown: string;
     };
     events: Record<MarketEventKind, string>;
   }

   export interface ScenarioPreset {
     id: ScenarioId;
     params: SimulationParams;
     scheduledShock?: { atTick: number; deltaTicks: number };
     copy: Record<
       PerspectiveId,
       {
         name: string;
         badge: string;
         summary: string;
         watchFor: string;
       }
     >;
   }
   ```

4. **`src/types/index.ts`**：统一 `export *` 重导出上述三个文件。

#### 独立验收任务 `V1`
- **验收步骤**：
  1. 执行 `npx tsc --noEmit`，退出码 `0`。
  2. 静态检查 `src/types/` 下所有文件不含任何外部包或业务目录 `import`（只允许 `./` 相互类型导入）。
  3. 确认上述所有常量与类型符号名与 `T2..T10` 引用完全一致。
- **独立提交**：
  - 仅暂存 `src/types/simulation.ts`, `src/types/worker.ts`, `src/types/scenario.ts`, `src/types/index.ts`。
  - 提交信息：`feat(market-microstructure): define shared contract types (M1)`。

---

### Task `T2`：M2a 确定性 PRNG 与整数 Tick 限价订单簿 LOB

- **前置依赖**：`V1`（Wave 1 并行泳道 A）
- **影响文件（新建）**：
  - `market-microstructure/src/engine/prng.ts`
  - `market-microstructure/src/engine/orderbook.ts`
  - `market-microstructure/src/engine/__tests__/orderbook.test.ts`

#### 执行细节
1. **`src/engine/prng.ts`**：
   - 导出类 `SeededRng`：
     - `constructor(seed: number)`（内部使用 `seed >>> 0` 归一化为 32-bit 无符号整数）
     - `next(): number`：Mulberry32 算法，返回 `[0, 1)` 均匀浮点数
     - `nextInt(min: number, max: number): number`：返回闭区间 `[min, max]` 整数
     - `nextGaussian(): number`：Box-Muller 变换（对 `u1` 做 `Math.max(u1, 1e-12)` 防 `Math.log(0)`）
     - `chance(prob: number): boolean`：`this.next() < prob`
2. **`src/engine/orderbook.ts`**：
   - 导出类 `LimitOrderBook`：
     - 内部字段：`bids: Map<number, Order[]>`, `asks: Map<number, Order[]>`, `orderIndex: Map<number, { side: Side; priceTick: number }>`, `nextOrderId = 1`, `nextTradeId = 1`, `lastPriceTick = INITIAL_PRICE_TICK`。
     - 方法声明：
       - `placeLimitOrder(side: Side, priceTick: number, qty: number, owner: BotKind, tick: number, feeRate: number): { orderId: number | null; trades: Trade[] }`
         - 价格规整：`Math.round(priceTick)` 并 clamp 到 `[MIN_PRICE_TICK, MAX_PRICE_TICK]`。
         - 买单先撮合 `asks` 中 `askPrice <= priceTick` 的最低卖价档（档内 FIFO）；卖单先撮合 `bids` 中 `bidPrice >= priceTick` 的最高买价档（档内 FIFO）。
         - 剩余 `remainingQty > 0` 时挂入对应价格队列并写入 `orderIndex`，返回新 `orderId`；全部成交返回 `orderId: null`。
       - `placeMarketOrder(side: Side, qty: number, owner: BotKind, tick: number, feeRate: number): { trades: Trade[]; unfilledQty: number }`
         - 沿对手盘最优价逐档撮合，直到 `qty === 0` 或对手盘耗尽；返回成交列表与未成交余量 `unfilledQty`。
       - `cancelOrder(orderId: number): boolean`
         - 通过 `orderIndex` O(1) 定位并移除订单；若该价位队列为空，立即从 `bids`/`asks` 删除该 key；返回是否成功撤销。
       - `cancelOrdersByOwner(owner: BotKind): number`
         - 撤销某类 Bot 的全部挂单（供 `MarketMakerBot` 重新报价或熔断撤单使用），返回撤单笔数。
       - `pruneStaleOrders(owner: BotKind, currentTick: number, maxAgeTicks: number): number`
         - 清理超时僵尸单（供 `NoiseBot` 限价单老化清理），返回清理笔数。
       - `getBestBid(): number | null`
       - `getBestAsk(): number | null`
       - `getMidTick(): number`（双边均有挂单取 `(bestBid + bestAsk) / 2`，缺任一边回退 `lastPriceTick`）
       - `getSpreadTicks(): number`（双边均有挂单返回 `bestAsk - bestBid`，否则返回 `0`）
       - `getSnapshot(depth?: number): BookSnapshot`（默认 `depth = 15`，每档精确拆分 `mmQty` 与 `otherQty`）
       - `getOrderCount(): number`
       - `reset(initialPriceTick?: number): void`
     - 交易费计算：`feeAmount = (fillPriceTick / PRICE_SCALE) * fillQty * feeRate`。

#### 独立验收任务 `V2`
- **验收步骤**：
  1. 在 `orderbook.test.ts` 覆盖并执行 `npx vitest run src/engine/__tests__/orderbook.test.ts`，全部通过：
     - **PRNG 确定性**：两个同种子 `SeededRng(42)` 连续生成 1000 个 `next()` 与 `nextGaussian()` 逐项全等。
     - **价格优先、时间优先**：同价位两笔买单按挂单先后顺序依次被卖单吃掉；高价买单优先于低价买单成交。
     - **无交叉盘不变量**：随机下 200 笔限价/市价单后，任意时刻 `bestBid === null || bestAsk === null || bestBid < bestAsk`。
     - **O(1) 撤单与空档清除**：撤掉最优档唯一挂单后，`bestBid`/`bestAsk` 立即回退到次优档，`getOrderCount()` 严格减 1。
     - **对手盘耗尽**：市价买单数量超过卖盘总量时，正确返回 `unfilledQty > 0` 且卖盘清空。
     - **按 owner 批量撤单与老化清理**：`cancelOrdersByOwner('MARKET_MAKER')` 不影响 `'NOISE'` 挂单。
  2. 执行 `npx tsc --noEmit` 退出码 `0`。
  3. 确认 `src/engine/prng.ts` 与 `src/engine/orderbook.ts` 零 DOM/React/Worker 引用。
- **独立提交**：
  - 仅暂存 `src/engine/prng.ts`, `src/engine/orderbook.ts`, `src/engine/__tests__/orderbook.test.ts`。
  - 提交信息：`feat(market-microstructure): implement seeded PRNG and integer-tick LOB (M2a)`。

---

### Task `T3`：M2b 价值过程、四类确定性 Bot 与主仿真器 `Simulation`

- **前置依赖**：`V2`（Wave 2）
- **影响文件（新建）**：
  - `market-microstructure/src/engine/valueProcess.ts`
  - `market-microstructure/src/engine/bots.ts`
  - `market-microstructure/src/engine/simulation.ts`
  - `market-microstructure/src/engine/index.ts`
  - `market-microstructure/src/engine/__tests__/simulation.test.ts`

#### 执行细节
1. **`src/engine/valueProcess.ts`**：
   - 导出类 `FundamentalValueProcess`：
     - `constructor(initialTick?: number, kappa?: number, sigma?: number)`（默认 `1000, 0.002, 0.65`）
     - `step(rng: SeededRng): number`：均值回归随机游走，clamp 至 `[MIN_PRICE_TICK + 50, MAX_PRICE_TICK - 50]`，返回当前浮点 `navTick`。
     - `injectShock(deltaTicks: number): number`：立即叠加 `deltaTicks` 并 clamp，返回新值。
     - `getValue(): number` / `reset(initialTick?: number): void`。
2. **`src/engine/bots.ts`**：
   - 导出 4 个高内聚 Bot 类（均只依赖 `LimitOrderBook`, `SeededRng`, `SimulationParams`）：
     - `NoiseBot`：
       - `step(book, rng, params, tick): Trade[]`
       - 按概率 `0.85` 到达；方向 `rng.chance(params.buyBias) ? 'BUY' : 'SELL'`；45% 市价单（qty `1..3`），55% 限价单（价格 `round(midTick + rng.nextGaussian() * 4)`，qty `1..4`）；每 5 tick 调用 `book.pruneStaleOrders('NOISE', tick, 45)`。
     - `MarketMakerBot`：
       - 维护状态：`inventory = 0`, `maxInventory = 32`, `emaVol = 1.2`, `toxicity = 0`, `cooldownRemaining = 0`, `withdrawn = false`, `lastRefTick = INITIAL_PRICE_TICK`。
       - `onTrades(trades: Trade[]): void`：根据 `buyer === 'MARKET_MAKER'` / `seller === 'MARKET_MAKER'` 更新 `inventory`；根据本 tick 市价吃单净方向与成交价跳动更新 `emaVol` 与 `toxicity`（EMA 平滑，单边毒性吃单推高 `toxicity`，自然衰减系数 `0.90`）。
       - `step(book, params, tick): { withdrewNow: boolean; recoveredNow: boolean }`：
         - 检查熔断条件：`Math.abs(inventory) >= maxInventory || toxicity >= 0.72` → 撤销所有 `MARKET_MAKER` 挂单，置 `cooldownRemaining = 12`，`withdrawn = true`，返回 `withdrewNow: true`（仅首次切换为 true 时触发）。
         - 冷却中递减 `cooldownRemaining`；归零后恢复报价并返回 `recoveredNow: true`。
         - 正常报价（每 2 tick 或盘口任一侧缺失时刷新）：
           - 保留价 $r = \text{midTick} - q \cdot 0.12 \cdot \max(\text{emaVol}^2, 1.0)$
           - 半价差 $\delta = \text{clamp}(\text{round}(2 + 1.4 \cdot \text{emaVol} + 14 \cdot \text{toxicity} + \text{midTick} \cdot \text{feeRate} \cdot 0.5), 1, 28)$
           - 撤销旧做市单并在 $r \pm \delta, r \pm (\delta+2), r \pm (\delta+4)$ 各挂 3 档（每档 qty `5, 5, 4`）。
       - `getState(): { inventory: number; maxInventory: number; withdrawn: boolean; toxicity: number }` / `reset(): void`。
     - `InformedBot`：
       - `step(book, rng, params, navTick, tick): Trade[]`
       - 若 `!rng.chance(params.informedRatio)` 直接返回 `[]`。
       - `feeTicks = Math.round(navTick * params.feeRate)`。
       - 若 `bestAsk !== null && navTick > bestAsk + feeTicks + 1`：市价买入 `rng.nextInt(3, 6)` 手。
       - 否则若 `bestBid !== null && navTick < bestBid - feeTicks - 1`：市价卖出 `rng.nextInt(3, 6)` 手。
     - `ArbitrageBot`：
       - 维护状态：`quotaRemaining: number`, `quotaMax: number`, `arbTradeCount: number`, `depletedNotified: boolean`。
       - `computeBandTicks(navTick: number, feeRate: number): number`：`Math.round(navTick * feeRate) + 2`。
       - `syncValve(arbValve: number, arbInfinite: boolean): void`：动态响应用户拖动套利阀门滑块（当滑块降到 `0` 时立即将 `quotaRemaining = 0`；当滑块调大时同步提升上限并补充差额）。
       - `step(book, params, navTick, tick): { trades: Trade[]; depletedNow: boolean; executedNow: boolean }`：
         - 若 `!params.arbInfinite && quotaRemaining <= 0` 返回空。
         - 计算 `band = computeBandTicks(navTick, params.feeRate)`。
         - 溢价突破：`bestBid !== null && bestBid > navTick + band` → 计算可执行量 `qty = params.arbInfinite ? 8 : Math.min(8, quotaRemaining)`，市价卖出，扣减 `quotaRemaining`。
         - 折价突破：`bestAsk !== null && bestAsk < navTick - band` → 同理市价买入，扣减 `quotaRemaining`。
         - 若执行后从 `> 0` 降为 `0` 且 `!depletedNotified`，标记并返回 `depletedNow: true`。
       - `getState()` / `reset(arbValve: number, arbInfinite: boolean): void`。
3. **`src/engine/simulation.ts`**：
   - 导出常量 `DEFAULT_SIMULATION_PARAMS: SimulationParams`（`arbValve: 60, arbInfinite: true, feeRate: 0.002, informedRatio: 0.08, buyBias: 0.58, seed: 42, ticksPerSecond: 30`）。
   - 导出类 `Simulation`：
     - `constructor(initialParams?: Partial<SimulationParams>)`
     - `step(): TickResult`：单步推进顺序严格固定（保证确定性）：
       1. `tick++`；
       2. `navTick = valueProcess.step(rng)`；
       3. `mmBot.step(...)`（做市商维护盘口或熔断撤单）；
       4. `noiseBot.step(...)`（散户到达）；
       5. `informedBot.step(...)`（知情者套利真实价值）；
       6. `arbBot.step(...)`（AP 跨市场平抑偏离）；
       7. 汇总本 tick 全部 `trades` 通知 `mmBot.onTrades(trades)`，累计 `cumulativeVolume`, `cumulativeFeeSink`, `tradeCount`；
       8. 组装关键 `MarketEvent[]`（`ARB_QUOTA_DEPLETED`, `MM_WITHDRAW`, `MM_RECOVER`, `LIQUIDITY_EXHAUSTED`）与 `SimulationMetrics`，返回 `TickResult`。
     - `updateParams(partial: Partial<SimulationParams>): void`（热更新参数，同步 `arbBot.syncValve`）
     - `injectShock(deltaTicks: number): MarketEvent`（立即跳变 `navTick` 并返回 `VALUE_SHOCK` 事件）
     - `reset(nextParams?: Partial<SimulationParams>): TickResult`（以相同或新 seed 重置全部状态并预热 1 步初始做市挂单，使初始画面即有完整盘口深度）
     - `getMetrics(): SimulationMetrics` / `getBookSnapshot(): BookSnapshot` / `getParams(): SimulationParams`。
4. **`src/engine/index.ts`**：导出 `SeededRng`, `LimitOrderBook`, `FundamentalValueProcess`, `NoiseBot`, `MarketMakerBot`, `InformedBot`, `ArbitrageBot`, `Simulation`, `DEFAULT_SIMULATION_PARAMS`。

#### 独立验收任务 `V3`
- **验收步骤**：
  1. 在 `simulation.test.ts` 编写并执行 `npx vitest run src/engine/__tests__/simulation.test.ts`，验证以下 5 个核心断言全部通过：
     - **M1 确定性**：两个 `new Simulation({ seed: 2026 })` 各跑 500 ticks，所有 `metrics` 字段完全相等。
     - **M2 阀门锁死溢价**：同种子运行 400 ticks（`buyBias: 0.65`），对比 `arbInfinite: true` 与 `arbInfinite: false, arbValve: 0`：后者的后半段平均 `premiumPct` 显著高于前者（`diff > 1.5`）。
     - **M3 交易摩擦相变**：对比 `feeRate: 0` 与 `feeRate: 0.04` 运行 400 ticks：高摩擦组 `arbBandTicks` 显著更大、`arbTradeCount` 更少且 `cumulativeFeeSink > 0`。
     - **M4 逆向选择与闪崩**：设置 `informedRatio: 0.45`，第 30 tick 调用 `injectShock(-45)`，随后运行 60 ticks 内：观测到 `maxSpreadTicks >= 2 * initialSpreadTicks` 且至少触发 1 次 `MM_WITHDRAW` 事件。
     - **M5 无 NaN / Infinity 泄露**：任意极端参数（`feeRate=0.05`, `informedRatio=0.6`, `arbValve=0`）连跑 1000 ticks，所有数值均为有限数且 `bestBid < bestAsk`。
  2. 静态扫描 `src/engine/` 无 `window`、`document`、`react`、`Worker` 字符串引用。
  3. 执行 `npx tsc --noEmit` 退出码 `0`。
- **独立提交**：
  - 仅暂存 `src/engine/valueProcess.ts`, `src/engine/bots.ts`, `src/engine/simulation.ts`, `src/engine/index.ts`, `src/engine/__tests__/simulation.test.ts`。
  - 提交信息：`feat(market-microstructure): implement deterministic bots and simulation engine (M2b)`。

---

### Task `T4`：M4 双世界观词典与 3 个预设实验剧本（`src/scenarios/`）

- **前置依赖**：`V1`（Wave 1 并行泳道 B）
- **影响文件（新建）**：
  - `market-microstructure/src/scenarios/perspectives.ts`
  - `market-microstructure/src/scenarios/presets.ts`
  - `market-microstructure/src/scenarios/index.ts`
  - `market-microstructure/src/scenarios/__tests__/scenarios.test.ts`

#### 执行细节
1. **`src/scenarios/perspectives.ts`**：
   - 导出常量 `PERSPECTIVES: Record<PerspectiveId, PerspectiveCopy>`：
     - `finance`（金融 ETF 视角）：标普/纳指 QDII ETF 场内盘口、外部净值 NAV、无套利申赎走廊、AP 外汇套利额度、交易手续费/冲击成本、知情交易者占比、外盘跳涨/跳空按钮、6 类事件中文金融播报模板。
     - `game`（游戏交易行视角）：EVE 吉他 4-4 / 前线交易行、版本补丁真实估值、跨区搬砖利润走廊、星门航道运力、交易行税/摩擦（暗黑 3 ↔ 流放之路）、内幕消息党占比、补丁加强/削弱泄露按钮、6 类事件中文游戏播报模板。
   - 导出纯函数 `formatMarketEvent(event: MarketEvent, perspective: PerspectiveId): string`：把事件格式化为带价格/tick 的单行播报文本（如 `[T#128] QDII 外汇额度耗尽！AP 停机，ETF 退化为封闭式基金` ↔ `[T#128] 星门航道运力耗尽！搬砖商断供，前线交易行彻底脱锚`）。
2. **`src/scenarios/presets.ts`**：
   - 导出常量 `SCENARIO_PRESETS: ScenarioPreset[]`，严格包含 4 项：
     1. `valve_lock`（阀门锁死）：`{ arbValve: 18, arbInfinite: false, feeRate: 0.002, informedRatio: 0.06, buyBias: 0.66, seed: 101, ticksPerSecond: 30 }`（先给少量额度让用户看到前几秒还能稳住，额度打光后瞬间脱锚炸溢价！）。
     2. `friction_phase`（摩擦相变）：`{ arbValve: 100, arbInfinite: true, feeRate: 0.035, informedRatio: 0.08, buyBias: 0.62, seed: 202, ticksPerSecond: 30 }`（直观展示宽无套利走廊 + 税费 Sink 回收）。
     3. `toxic_crash`（毒性流闪崩）：`{ arbValve: 40, arbInfinite: false, feeRate: 0.002, informedRatio: 0.45, buyBias: 0.52, seed: 303, ticksPerSecond: 30 }`，并配置 `scheduledShock: { atTick: 45, deltaTicks: -45 }`（开跑 1.5 秒自动触发外盘跳空/补丁大削弱，立刻诱发做市商撤单闪崩）。
     4. `free_sandbox`（自由沙盒）：`{ arbValve: 60, arbInfinite: true, feeRate: 0.002, informedRatio: 0.10, buyBias: 0.58, seed: 42, ticksPerSecond: 30 }`。
   - 导出辅助函数 `getScenarioPreset(id: ScenarioId): ScenarioPreset`。
3. **`src/scenarios/index.ts`**：重导出 `PERSPECTIVES`, `formatMarketEvent`, `SCENARIO_PRESETS`, `getScenarioPreset`。

#### 独立验收任务 `V4`
- **验收步骤**：
  1. 在 `scenarios.test.ts` 执行 `npx vitest run src/scenarios/__tests__/scenarios.test.ts`：
     - 校验 `finance` 与 `game` 两个词典对象的所有字段均为非空字符串，且覆盖全部 6 种 `MarketEventKind`。
     - 校验 `formatMarketEvent` 对 6 种事件在双视角下输出的文本不同（确实反映不同隐喻）且包含 tick 编号。
     - 校验 4 个剧本的 `params` 数值均在合法边界内（`feeRate in [0, 0.05]`, `informedRatio in [0, 0.6]`, `arbValve in [0, 100]`）。
  2. 执行 `npx tsc --noEmit` 退出码 `0`。
- **独立提交**：
  - 仅暂存 `src/scenarios/perspectives.ts`, `src/scenarios/presets.ts`, `src/scenarios/index.ts`, `src/scenarios/__tests__/scenarios.test.ts`。
  - 提交信息：`feat(market-microstructure): add dual-perspective copy and scenario presets (M4)`。

---

### Task `T5`：M5 Canvas 2D 高性能双图渲染内核（`src/render/`）

- **前置依赖**：`V1`（Wave 1 并行泳道 C）
- **影响文件（新建）**：
  - `market-microstructure/src/render/theme.ts`
  - `market-microstructure/src/render/priceChart.ts`
  - `market-microstructure/src/render/orderBookChart.ts`
  - `market-microstructure/src/render/index.ts`
  - `market-microstructure/src/render/__tests__/render.test.ts`

#### 执行细节
1. **`src/render/theme.ts`**：
   - 导出常量 `CANVAS_THEME`（复用 Neobrutalism 视觉色板：`bg: '#FFFFFF'`, `grid: '#E5E0D5'`, `border: '#000000'`, `priceLine: '#000000'`, `navLine: '#2563EB'`, `corridorFill: 'rgba(96, 165, 250, 0.16)'`, `corridorStroke: 'rgba(37, 99, 235, 0.45)'`, `premiumFill: 'rgba(255, 107, 107, 0.28)'`, `discountFill: 'rgba(74, 222, 128, 0.28)'`, `ghostLine: 'rgba(147, 51, 234, 0.65)'`, `bidMm: '#22C55E'`, `bidOther: '#86EFAC'`, `askMm: '#EF4444'`, `askOther: '#FCA5A5'`, `highlightYellow: '#FFDC58'`, `fontMono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'`）。
   - 导出纯函数 `computePriceDomain(series: OhlcPoint[], ghost: GhostSeries | null): { minTick: number; maxTick: number }`（自动包络 `highTick`/`lowTick`/`navTick ± arbBandTicks` 与 `ghost` 曲线，并预留上下 12% 视觉边距，最小跨度不小于 `24` ticks 防画面剧烈抖动）。
   - 导出纯函数 `formatTickPrice(tick: number): string`（`(tick / PRICE_SCALE).toFixed(1)`）。
2. **`src/render/priceChart.ts`**：
   - 导出接口 `PriceChartRenderInput`: `{ frame: RenderFrame; ghost: GhostSeries | null; copy: PerspectiveCopy }`。
   - 导出类 `PriceNavChartRenderer`：
     - `constructor(canvas: HTMLCanvasElement)`
     - `resize(width: number, height: number, dpr?: number): void`（同步设置 `canvas.width/height` 与 `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`）
     - `render(input: PriceChartRenderInput): void`：绘制顺序严格分层：
       1. 清屏 + 网格线 + 右侧 Y 轴价格刻度（等宽字体）；
       2. **无套利走廊带**：连接每根柱的 `navTick + arbBandTicks` 与 `navTick - arbBandTicks` 填充半透明天蓝带并描上下虚线边；
       3. **溢价/折价面积着色**：场内 `closeTick` 高于 `navTick` 区域填充珊瑚红半透明，低于则填薄荷绿；
       4. **Ghost Curve 残影线**（若存在）：按 `tick` 对齐绘制紫色粗虚线，并在右上标注残影对比图例；
       5. **外部真实价值 $V_t$ 虚线**（天蓝 2px 虚线）；
       6. **场内成交价主曲线 + OHLC 极值针尖**：每个聚合点先画 `lowTick ~ highTick` 极值竖影线（确保闪崩尖峰肉眼锐利可见），再用 `2.5px` 纯黑折线连接 `closeTick`；
       7. **关键事件竖向标牌**：对可视窗口内的 `ARB_QUOTA_DEPLETED`、`MM_WITHDRAW`、`VALUE_SHOCK` 画硬边 Neobrutalism 小标签（黄/红底 + 黑框）；
       8. 左上角精简内联图例条。
     - `dispose(): void`。
3. **`src/render/orderBookChart.ts`**：
   - 导出接口 `OrderBookRenderInput`: `{ frame: RenderFrame; copy: PerspectiveCopy }`。
   - 导出类 `OrderBookDepthRenderer`：
     - `constructor(canvas: HTMLCanvasElement)`
     - `resize(width: number, height: number, dpr?: number): void`
     - `render(input: OrderBookRenderInput): void`：
       - 采用经典直观的**上下对称阶梯盘口（Ladder）**：
         - 上半区：卖盘 `asks`（前 10 档，卖一贴近中线），横向柱状条带 `1.5px` 纯黑描边，分两段堆叠色块展示 `mmQty`（深红）与 `otherQty`（浅红），右侧显示档位总量、左侧显示价格；
         - 中间带：**Spread 状态条**（黑框黄底显示 `Spread: X.X`；若 `mmWithdrawn === true` 则切换为醒目珊瑚红闪烁条 `做市商已撤单 / 流动性抽空`）；
         - 下半区：买盘 `bids`（前 10 档，买一贴近中线），分两段展示 `mmQty`（深绿）与 `otherQty`（浅绿）；
         - 成交脉冲高亮：若 `lastTradePulse` 命中某价位，在该行叠加短暂电光黄边框脉冲。
     - `dispose(): void`。
4. **`src/render/index.ts`**：重导出 `CANVAS_THEME`, `computePriceDomain`, `formatTickPrice`, `PriceNavChartRenderer`, `OrderBookDepthRenderer`。

#### 独立验收任务 `V5`
- **验收步骤**：
  1. 在 `render.test.ts`（`@vitest-environment jsdom`）执行 `npx vitest run src/render/__tests__/render.test.ts`：
     - 验证 `computePriceDomain` 在空数组、含极大闪崩 `lowTick`、含 `GhostSeries` 三种情况下均返回合法区间且满足最小跨度 `>= 24` ticks。
     - 构造 mock `CanvasRenderingContext2D`（spy `beginPath`/`moveTo`/`lineTo`/`fillRect`/`stroke`/`fillText`），分别驱动 `PriceNavChartRenderer.render` 与 `OrderBookDepthRenderer.render` 处理正常帧、空盘口帧与 `mmWithdrawn = true` 熔断帧，断言无异常且确实绘制了主线、走廊与盘口条。
  2. 静态确认 `src/render/` 零 `react`、零 `src/engine`、零 `src/worker` 引用。
  3. 执行 `npx tsc --noEmit` 退出码 `0`。
- **独立提交**：
  - 仅暂存 `src/render/theme.ts`, `src/render/priceChart.ts`, `src/render/orderBookChart.ts`, `src/render/index.ts`, `src/render/__tests__/render.test.ts`。
  - 提交信息：`feat(market-microstructure): implement Canvas 2D price and LOB renderers (M5)`。

---

### Task `T6`：M6 Neobrutalism 基础组件库（`src/components/neobrutalism/`）

- **前置依赖**：`V1`（Wave 1 并行泳道 D）
- **影响文件（新建）**：
  - `market-microstructure/src/components/neobrutalism/Button.tsx`
  - `market-microstructure/src/components/neobrutalism/Card.tsx`
  - `market-microstructure/src/components/neobrutalism/Slider.tsx`
  - `market-microstructure/src/components/neobrutalism/Badge.tsx`
  - `market-microstructure/src/components/neobrutalism/Switch.tsx`
  - `market-microstructure/src/components/neobrutalism/Progress.tsx`
  - `market-microstructure/src/components/neobrutalism/index.ts`
  - `market-microstructure/src/components/neobrutalism/__tests__/components.test.tsx`

#### 执行细节
所有组件遵循 `ekmas/neobrutalism-components` 风格：`border-2 border-border rounded-base shadow-shadow`，无业务耦合：

1. **`Button.tsx`**：
   - `export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>`:
     - `variant?: 'default' | 'neutral' | 'danger' | 'success' | 'blue' | 'noShadow'`
     - `size?: 'sm' | 'md' | 'icon'`
     - `active?: boolean`（选中态保持按下样式 `translate-x-[2px] translate-y-[2px] shadow-none`）
   - 默认悬停/按压具备 `hover:translate-x-[2px] hover:translate-y-[2px] active:translate-x-boxShadowX active:translate-y-boxShadowY active:shadow-none` 机械按压感。
2. **`Card.tsx`**：
   - 导出 `Card`, `CardHeader`, `CardTitle`, `CardContent`（`bg-secondary-background border-2 border-border rounded-base shadow-shadow`）。
3. **`Slider.tsx`**：
   - `export interface SliderProps`: `{ label: string; value: number; min: number; max: number; step: number; displayValue: string; hint?: string; accentClass?: string; disabled?: boolean; rightSlot?: React.ReactNode; onChange: (value: number) => void }`
   - 使用 `<input type="range" className="nb-slider ...">` + 顶部粗体标签与等宽数字徽章 + 右侧可选扩展插槽（用于套利阀门的「无限 ∞」切换开关）。
4. **`Badge.tsx`**：
   - `variant?: 'main' | 'neutral' | 'green' | 'red' | 'blue' | 'violet'`，用于 KPI 状态灯与剧本标签。
5. **`Switch.tsx`**：
   - 双态粗黑框拨片开关：`{ checked: boolean; onCheckedChange: (checked: boolean) => void; leftLabel: string; rightLabel: string; ariaLabel?: string }`，专用于顶部「金融 ETF ↔ 游戏交易行」切换及「无限额度」切换，具备 `role="switch"` 与 `aria-checked`。
6. **`Progress.tsx`**：
   - 双向/单向粗黑框进度条：`{ value: number; min?: number; max: number; dangerThreshold?: number; bidirectional?: boolean; barColorClass?: string }`（支持做市商正负库存中轴条与套利剩余额度条）。
7. **`index.ts`**：统一导出上述全部组件及 Props 类型。

#### 独立验收任务 `V6`
- **验收步骤**：
  1. 在 `components.test.tsx`（`@vitest-environment jsdom`）执行 `npx vitest run src/components/neobrutalism/__tests__/components.test.tsx`：
     - `Button` 渲染不同 variant、触发 `onClick`、`disabled` 时不触发。
     - `Slider` 触发 `change` 事件时回调准确数值并渲染 `displayValue`。
     - `Switch` 点击切换 `aria-checked` 状态并回调 `onCheckedChange`。
     - `Progress` 在单向与双向模式（负库存/正库存）均正确渲染无越界。
     - 所有核心组件节点均包含 `border-2` 与 `border-border` 样式类。
  2. 静态检查 `src/components/neobrutalism/` 零业务目录引用（不导入 `engine`/`worker`/`scenarios`/`features`）。
  3. 执行 `npx tsc --noEmit` 退出码 `0`。
- **独立提交**：
  - 仅暂存 `src/components/neobrutalism/` 下 8 个文件。
  - 提交信息：`feat(market-microstructure): add neobrutalism UI primitives (M6)`。

---

### Task `T7`：M3 极值保留 Conflation 环形缓冲与 Web Worker 调度（`src/worker/`）

- **前置依赖**：`V3`（Wave 3）
- **影响文件（新建）**：
  - `market-microstructure/src/worker/conflation.ts`
  - `market-microstructure/src/worker/sim.worker.ts`
  - `market-microstructure/src/worker/client.ts`
  - `market-microstructure/src/worker/index.ts`
  - `market-microstructure/src/worker/__tests__/conflation.test.ts`

#### 执行细节
1. **`src/worker/conflation.ts`**：
   - 导出类 `ConflationRingBuffer`：
     - `constructor(capacity?: number, maxEvents?: number)`（默认 `capacity = 240` 根聚合柱，`maxEvents = 24` 条近期事件）
     - `pushBatch(results: TickResult[]): void`：
       - 若 `results.length === 0` 直接返回；
       - 将整批 `results` 聚合为 1 个 `OhlcPoint`：
         - `openTick = results[0].metrics.lastPriceTick`
         - `closeTick = results[results.length - 1].metrics.lastPriceTick`
         - `highTick = max(每步 lastPriceTick 以及本步所有 trades.priceTick)`
         - `lowTick = min(每步 lastPriceTick 以及本步所有 trades.priceTick)`（**铁律：确保单 tick 闪崩成交极值 100% 保留！**）
         - `navTick = last.metrics.navTick`、`arbBandTicks = last.metrics.arbBandTicks`、`volume = sum(本批全部成交量)`；
       - 环形覆盖写入 `series` 数组（长度不超过 `capacity`）；
       - 合并本批全部 `events` 到 `recentEvents`（截断至最新 `maxEvents` 条），更新 `lastTradePulse`（取本批最后一笔成交）。
     - `buildFrame(lastResult: TickResult, running: boolean, speedMultiplier: SpeedMultiplier): RenderFrame`
     - `clear(): void`。
2. **`src/worker/sim.worker.ts`**：
   - Worker 主线程消息监听 `self.onmessage = (e: MessageEvent<WorkerCommand>) => ...`：
     - 维护 `sim: Simulation`, `buffer: ConflationRingBuffer`, `running = false`, `speedMultiplier: SpeedMultiplier = 1`, `timerId: number | null = null`, `tickAccumulator = 0`, `lastTickTime = 0`。
     - 定时驱动循环（`setInterval(..., 16)` ≈ 60Hz）：
       - 根据 `dt * params.ticksPerSecond * speedMultiplier` 计算本帧应执行的 tick 数（单帧上限 clamp 至 `60` 防切后台标签页回切时雪崩）；
       - 批量执行 `sim.step()`，送入 `buffer.pushBatch(batch)`，立即 `self.postMessage({ type: 'FRAME', frame })`。
     - 完整处理 8 种 `WorkerCommand`：`INIT`, `START`, `PAUSE`, `RESET`, `UPDATE_PARAMS`, `SET_SPEED`, `INJECT_SHOCK`, `STEP_ONCE`。
     - 任何异常均捕获并通过 `{ type: 'ERROR', message }` 回传，不静默崩溃。
3. **`src/worker/client.ts`**：
   - 导出类 `SimWorkerClient`：
     - `constructor(onFrame: (frame: RenderFrame) => void, onError?: (message: string) => void)`：使用 `new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' })` 创建标准 Vite ESM Worker。
     - 方法：`init(params, maxHistory?)`, `start()`, `pause()`, `reset(params?)`, `updateParams(params)`, `setSpeed(speed)`, `injectShock(deltaTicks)`, `stepOnce()`, `dispose()`（调用 `worker.terminate()`）。
4. **`src/worker/index.ts`**：导出 `ConflationRingBuffer`, `SimWorkerClient`。

#### 独立验收任务 `V7`
- **验收步骤**：
  1. 在 `conflation.test.ts` 执行 `npx vitest run src/worker/__tests__/conflation.test.ts`：
     - **P2 极值保留断言**：构造 20 个 `TickResult` 批次，其中第 7 个 tick 出现价格 `820` 的闪崩低点，其余均在 `1000` 左右；断言 `pushBatch` 产出的 `OhlcPoint.lowTick === 820`、`openTick/closeTick` 准确。
     - **环形容量上限断言**：连续推入 300 个批次后，`series.length === 240` 且最早的旧点被 FIFO 淘汰。
     - **事件与脉冲断言**：批次中含 `MM_WITHDRAW` 事件与成交记录时，`recentEvents` 与 `lastTradePulse` 均正确更新。
  2. 执行 `npx tsc --noEmit` 退出码 `0`。
- **独立提交**：
  - 仅暂存 `src/worker/conflation.ts`, `src/worker/sim.worker.ts`, `src/worker/client.ts`, `src/worker/index.ts`, `src/worker/__tests__/conflation.test.ts`。
  - 提交信息：`feat(market-microstructure): add OHLC conflation buffer and web worker bridge (M3)`。

---

### Task `T8`：M7a 状态编排 Hook + 顶栏 / KPI 状态条 / 事件播报条

- **前置依赖**：`V4`, `V6`, `V7`（Wave 4 并行泳道 1）
- **影响文件（新建）**：
  - `market-microstructure/src/features/sandbox/useSimulation.ts`
  - `market-microstructure/src/features/sandbox/HeaderBar.tsx`
  - `market-microstructure/src/features/sandbox/KpiStrip.tsx`
  - `market-microstructure/src/features/sandbox/EventTicker.tsx`

#### 执行细节
1. **`src/features/sandbox/useSimulation.ts`**：
   - 导出 Hook `useSimulation()`，职责如下：
     - 管理 React 状态：`perspective: PerspectiveId`（默认 `'finance'`）、`activeScenarioId: ScenarioId`（默认 `'free_sandbox'`）、`params: SimulationParams`、`speed: SpeedMultiplier`（默认 `1`）、`running: boolean`、`uiMetrics: SimulationMetrics | null`（100ms 节流更新供 KPI 条渲染）、`recentEvents: MarketEvent[]`、`ghost: GhostSeries | null`。
     - 管理高频 `frameRef: React.MutableRefObject<RenderFrame | null>` 与订阅器 `subscribeFrame(listener: (frame: RenderFrame) => void): () => void`，使 Canvas 面板能以 60fps 直接收到帧回调而**零触发 React 重渲染**。
     - 支持 `scheduledShock`：当加载带定时冲击的剧本（如 `toxic_crash` 在 tick 45 注入 `-45` ticks）时，在帧回调检测到 `metrics.tick >= scheduledShock.atTick` 自动触发一次 `client.injectShock(...)` 并标记已触发。
     - 导出操作方法：
       - `setPerspective(p: PerspectiveId): void`（纯 UI 切换，**绝不重置仿真**）
       - `loadScenario(id: ScenarioId): void`（更新参数 → 清空/保留残影由用户控制 → `reset` + `start`）
       - `updateParam<K extends keyof SimulationParams>(key: K, value: SimulationParams[K]): void`
       - `togglePlay(): void` / `reset(): void` / `setSpeed(s: SpeedMultiplier): void` / `injectShock(deltaTicks: number): void`
       - `captureGhost(): void`（把当前 `frameRef.current.series` 快照为 `GhostSeries` 保存，用于同种子对照）
       - `clearGhost(): void`。
2. **`src/features/sandbox/HeaderBar.tsx`**：
   - Props：`{ perspective: PerspectiveId; copy: PerspectiveCopy; onPerspectiveChange: (p: PerspectiveId) => void }`
   - 展示粗体主标题、一句话核心命题副标题，以及右侧醒目的 Neobrutalism 双视角 `Switch`（「金融 ETF ↔ 游戏交易行」）。
3. **`src/features/sandbox/KpiStrip.tsx`**：
   - Props：`{ metrics: SimulationMetrics | null; copy: PerspectiveCopy }`
   - 4 个并排 Neobrutalism 紧凑卡片（一屏内高度不超过 `72px`）：
     1. 实时溢价率（`+X.XX%` / `-X.XX%`，绝对值 `> 1.5%` 亮珊瑚红告警徽章）
     2. 当前买卖价差（`X.X` + 交易税累计 Sink 副读数）
     3. 做市商库存（双向 `Progress` 条 + 若 `mmWithdrawn` 亮红色 `已撤单` 徽章）
     4. 套利阀门状态（若 `arbInfinite` 显示绿色 `∞ 畅通`；否则显示 `Progress` 剩余额度，归零时亮红色 `锁死` 徽章）。
4. **`src/features/sandbox/EventTicker.tsx`**：
   - Props：`{ events: MarketEvent[]; perspective: PerspectiveId }`
   - 单行粗黑边框播报条，调用 `formatMarketEvent` 展示最新 1 条关键微观事件（无事件时显示引导提示），随 `perspective` 即时切换双世界观措辞。

#### 独立验收任务 `V8`
- **验收步骤**：
  1. 执行 `npx tsc --noEmit` 退出码 `0`。
  2. 检查 `useSimulation.ts`：`setPerspective` 中不调用 `client.reset()`；Canvas 订阅器通过 listener 列表直接分发，不把整个 `series` 塞入高频 `useState`。
  3. 检查 `HeaderBar.tsx`, `KpiStrip.tsx`, `EventTicker.tsx` 仅复用 `M6` 组件与 `M4` 词典，无硬编码单视角文案。
- **独立提交**：
  - 仅暂存 `src/features/sandbox/useSimulation.ts`, `src/features/sandbox/HeaderBar.tsx`, `src/features/sandbox/KpiStrip.tsx`, `src/features/sandbox/EventTicker.tsx`。
  - 提交信息：`feat(market-microstructure): add simulation hook, header, KPI strip and ticker (M7a)`。

---

### Task `T9`：M7b 画布包装组件 + 3 滑块控制坞 + 剧本引导卡片

- **前置依赖**：`V4`, `V5`, `V6`（Wave 4 并行泳道 2，与 `T8` 完全并行无文件冲突）
- **影响文件（新建）**：
  - `market-microstructure/src/features/sandbox/ChartPanel.tsx`
  - `market-microstructure/src/features/sandbox/OrderBookPanel.tsx`
  - `market-microstructure/src/features/sandbox/ControlDock.tsx`
  - `market-microstructure/src/features/sandbox/ScenarioCards.tsx`

#### 执行细节
1. **`src/features/sandbox/ChartPanel.tsx`**：
   - Props：`{ subscribeFrame: (cb: (f: RenderFrame) => void) => () => void; getLatestFrame: () => RenderFrame | null; ghost: GhostSeries | null; copy: PerspectiveCopy }`
   - 内部持有 `<canvas ref={canvasRef}>` 与 `ResizeObserver`，实例化 `PriceNavChartRenderer`；在 `subscribeFrame` 回调中直接调用 `renderer.render(...)`；当 `copy` 或 `ghost` 变更时立刻用 `getLatestFrame()` 触发一次重绘（保证暂停时切视角也能立刻刷新画布图例）。
2. **`src/features/sandbox/OrderBookPanel.tsx`**：
   - Props：`{ subscribeFrame: (cb: (f: RenderFrame) => void) => () => void; getLatestFrame: () => RenderFrame | null; copy: PerspectiveCopy }`
   - 内部持有 `<canvas ref={canvasRef}>` 与 `ResizeObserver`，实例化 `OrderBookDepthRenderer`；同理支持高频直接渲染与 `copy` 变更即时重绘。
3. **`src/features/sandbox/ScenarioCards.tsx`**：
   - Props：`{ activeScenarioId: ScenarioId; perspective: PerspectiveId; onSelect: (id: ScenarioId) => void }`
   - 渲染 `SCENARIO_PRESETS` 4 个紧凑 Neobrutalism 按钮卡片（横向一排），高亮当前激活剧本，悬浮或下方精简一行显示该剧本的 `watchFor` 观察提示。
4. **`src/features/sandbox/ControlDock.tsx`**：
   - Props：`{ params: SimulationParams; running: boolean; speed: SpeedMultiplier; hasGhost: boolean; copy: PerspectiveCopy; onParamChange: <K extends keyof SimulationParams>(k: K, v: SimulationParams[K]) => void; onTogglePlay: () => void; onReset: () => void; onSpeedChange: (s: SpeedMultiplier) => void; onInjectShock: (deltaTicks: number) => void; onCaptureGhost: () => void; onClearGhost: () => void }`
   - 两行紧凑 Neobrutalism 面板：
     - 上行（3 列等宽）：
       1. 滑块 1：套利阀门（`0..100`）+ 右侧「无限 ∞」快捷切换 `Button`；
       2. 滑块 2：交易摩擦/税（`0.0% ~ 5.0%`，步长 `0.1%`）；
       3. 滑块 3：知情交易者占比（`0% ~ 60%`，步长 `2%`）。
     - 下行（工具动作条）：播放/暂停、重置、倍速（`1x` / `2x` / `5x`）、Seed 数字微调器（`#42` + 随机换种按钮）、残影对比按钮（`定格残影` / `清除残影`）、双方向冲击按钮（`+3.5%` / `-4.5%`）。

#### 独立验收任务 `V9`
- **验收步骤**：
  1. 执行 `npx tsc --noEmit` 退出码 `0`。
  2. 检查 `ChartPanel.tsx` 与 `OrderBookPanel.tsx` 均正确清理 `ResizeObserver`、取消 `subscribeFrame` 订阅并调用 `renderer.dispose()`（无内存泄漏）。
  3. 检查 `ControlDock.tsx` 严格只暴露 3 个主滑块与必要实验控制项，不做冗余参数堆积。
- **独立提交**：
  - 仅暂存 `src/features/sandbox/ChartPanel.tsx`, `src/features/sandbox/OrderBookPanel.tsx`, `src/features/sandbox/ControlDock.tsx`, `src/features/sandbox/ScenarioCards.tsx`。
  - 提交信息：`feat(market-microstructure): add chart panels, scenario cards and control dock (M7b)`。

---

### Task `T10`：M7c 单屏总装、应用入口与子项目 README

- **前置依赖**：`V8`, `V9`（Wave 5）
- **影响文件（新建）**：
  - `market-microstructure/src/features/sandbox/SandboxPage.tsx`
  - `market-microstructure/src/features/sandbox/index.ts`
  - `market-microstructure/src/App.tsx`
  - `market-microstructure/src/main.tsx`
  - `market-microstructure/README.md`

#### 执行细节
1. **`src/features/sandbox/SandboxPage.tsx`**：
   - 调用 `useSimulation()`，按 [DESIGN.md §5.2](file:///D:/dev/fast-demo/market-microstructure/docs/DESIGN.md) 装配单屏响应式布局（桌面端 `min-h-screen lg:h-screen lg:overflow-hidden flex flex-col gap-2.5 p-3 bg-bg`）：
     - 顶栏 `HeaderBar` + `ScenarioCards`
     - `KpiStrip`
     - 主视觉双图网格 `grid-cols-1 lg:grid-cols-12 flex-1 min-h-[300px] gap-3`（`ChartPanel` 占 `lg:col-span-8`，`OrderBookPanel` 占 `lg:col-span-4`）
     - `EventTicker`
     - `ControlDock`
   - 首次挂载自动以 `free_sandbox` 启动运行，用户打开即看到活的盘口与价格波动。
2. **`src/features/sandbox/index.ts`**：导出 `SandboxPage`。
3. **`src/App.tsx`**：渲染 `<SandboxPage />`。
4. **`src/main.tsx`**：导入 `./styles/neobrutalism.css`，以 `<StrictMode>` 挂载 `<App />` 到 `#root`。
5. **`market-microstructure/README.md`**：简明说明项目命题、本地启动命令、测试命令与 GitHub Pages 构建方式。

#### 独立验收任务 `V10`（全链路终验）
- **验收步骤**：
  1. **静态类型与全量单元测试**：
     - `npx tsc --noEmit` → 退出码 `0`。
     - `npx vitest run` → 全部测试套件（`orderbook`, `simulation`, `scenarios`, `render`, `components`, `conflation`）100% 通过。
  2. **生产静态构建验收**：
     - `npm run build` → 成功生成 `dist/` 且无告警错误，核实 `dist/index.html` 中所有资源均为相对路径 `./assets/...`。
  3. **真实浏览器运行时验收**（通过 `npm run preview` + 本地浏览器打开验证）：
     - 打开页面无任何 Console Error / Worker 加载报错，盘口与主图在 1 秒内实时跳动；
     - 在 `1440×900` 视口下一屏完整展示全部核心区域，视觉呈现清晰 Neobrutalism 粗黑框 + 硬阴影；
     - 点击切换「金融 ETF ↔ 游戏交易行」，文案即时切换且 tick 计数连续未归零；
     - 依次点击 3 个预设实验剧本：
       1. 「阀门锁死」运行 ~10 秒后额度归零并出现显著正向溢价红区；
       2. 「摩擦相变」价格图显示明显增宽的无套利走廊带且 Sink 累积上升；
       3. 「毒性流闪崩」触发跳变后出现做市商撤单红条与闪崩针尖；
     - 点击「定格残影」→ 更改滑块 → 点击「重置」，主图成功叠加紫色残影虚线对比。
- **独立提交**：
  - 仅暂存 `src/features/sandbox/SandboxPage.tsx`, `src/features/sandbox/index.ts`, `src/App.tsx`, `src/main.tsx`, `README.md`。
  - 提交信息：`feat(market-microstructure): assemble sandbox page and finalize app entry (M7c)`。
