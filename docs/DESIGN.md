# 市场微观结构 × 游戏虚拟经济交互沙盒 — 设计文档

> 项目路径：`market-microstructure/`  
> 形态：单屏直达交互实验台（Explorable Explanations × 确定性多智能体沙盒）  
> 技术栈：Vite + React 19 + TypeScript + Tailwind CSS v4 + Canvas 2D + Web Worker  
> 视觉风格：Neobrutalism（参考 [ekmas/neobrutalism-components](https://github.com/ekmas/neobrutalism-components) 设计令牌与交互质感）

---

## 1. 项目背景

金融工程中的**市场微观结构（Market Microstructure）**与多人网游中的**虚拟经济设计（Virtual Economies）**在底层几乎完全同构：它们都不停留在静态供需曲线，而是研究在具体的**撮合规则、信息不对称、交易摩擦与套利阀门约束**下，异质参与者如何涌现出价格、价差、持续溢价、流动性枯竭与闪崩。

现实与游戏世界存在四组精确映射：

| 底层微观机制 | 金融市场实例 | 游戏虚拟经济实例 |
| --- | --- | --- |
| 限价订单簿（LOB） | 纳斯达克连续竞价撮合引擎 | *EVE Online* 吉他 4-4 全玩家交易中心 |
| 逆向选择与价差（Glosten-Milgrom 1985） | 知情交易者收割做市商，迫使买卖价差拉宽 | 版本更新前内幕泄露，大商人拉宽收售差价 |
| 库存风险与报价偏移（Avellaneda-Stoikov 2008） | 做市商按库存偏移报价，库存失控时撤单触发闪崩 | 囤货大商压货过多降价出清，恐慌时撤单导致盘口抽空 |
| 套利限制与交易摩擦（Limits to Arbitrage / Sink） | QDII 外汇额度锁死导致 ETF 退化为封闭式基金炸出高溢价 | *EVE* 航道封锁引发前线高溢价；*暗黑 3* 零摩擦拍卖行通缩 vs *流放之路* 高摩擦消耗品稳定经济 |

结合 **Explorable Explanations（可探索式交互图解）** 理念，本项目把这套底层博弈做成一个「纯前端、零后端、确定性驱动」的实时交互玩具，核心命题是：

> **为什么限额一卡死，ETF 和游戏交易行就会一起失控？**

### 关键架构前提

1. **绝不把大语言模型放进撮合循环**：所有市场参与者均为纯确定性数学状态机（总计约 250~300 行核心逻辑），支撑每秒数百至上千 tick 的连续微观动力学，保证单变量因果实验可 100% 复现。
2. **纯静态、零外部依赖**：不接入真实行情 API、不建后端数据库与账号系统、不引入大模型调用成本，构建产物可直接部署至 GitHub Pages。

---

## 2. 项目目的

1. **30 秒建立直觉顿悟**：用户打开页面无需阅读冗长文档，拖动 3 个核心滑块（或点击 3 个预设实验剧本），30 秒内亲眼看到：
   - 套利阀门归零瞬间，场内价格脱锚并炸出持续高溢价；
   - 交易摩擦/交易税变化时，无套利灰色走廊实时伸缩并引发成交率相变；
   - 知情交易者占比升高叠加外部价值跳变时，做市商库存失衡、价差骤宽并触发撤单闪崩。
2. **可复现的单变量因果对照实验**：通过固定 PRNG 种子（Seed）与「同种子残影对比（Ghost Curve）」，用户可以在保持随机数序列完全一致的前提下，只改一个参数重跑仿真，直接同屏对比两次价格轨迹。
3. **跨界同构一键显影**：通过顶部「金融 ETF ↔ 游戏交易行」视角切换，不中断仿真地切换全部术语、图例与播报文案，让用户直观看见“换了皮肤，底层动力学完全一致”。
4. **工程美学示范**：高内聚低耦合的模块化边界 + Web Worker 极值保留（OHLC Conflation）渲染解耦 + Neobrutalism 触感式交互组件。

---

## 3. 系统架构与模块拆分（高内聚、低耦合）

项目划分为 **7 个边界清晰的模块（M1 ~ M7）**，严格遵循**单向无环依赖（DAG）**原则：底层的计算与渲染内核彻底脱离 React，所有跨模块通信都只依赖共享契约层 `src/types/`。

### 3.1 模块全景与职责边界

| 模块编号 | 目录路径 | 模块定位 | 高内聚内容（内部负责什么） | 低耦合边界（禁止做什么） |
| --- | --- | --- | --- | --- |
| **M1** | `src/types/` | 共享数据契约层 | 定义整数 Tick 类型、订单/成交/事件、仿真配置、Worker 消息协议、帧快照 DTO、视角词典与剧本类型 | 零运行时业务逻辑；不依赖任何其他业务目录与外部 UI 库 |
| **M2** | `src/engine/` | 确定性仿真引擎 | Mulberry32 PRNG、整数 Tick 限价订单簿（LOB）、外部真实价值演化过程、4 类确定性 Bot、主仿真器 `Simulation` | **零 DOM / React / Worker / Canvas 依赖**；必须可在 Node/Vitest 中独立运行 |
| **M3** | `src/worker/` | 线程调度与帧聚合层 | Web Worker 仿真主循环、多 tick Conflation 批处理、OHLC 极值保留环形缓冲、主线程强类型客户端 `SimWorkerClient` | 不包含 React Hook；不直接操作 DOM/Canvas |
| **M4** | `src/scenarios/` | 双世界观与实验剧本层 | 「金融 ETF」与「游戏交易行」双视角术语映射词典、事件文案格式化器、3 个预校准实验剧本 + 自由沙盒默认配置 | 纯数据与纯格式化函数；不依赖引擎实例、Worker 或 React 组件 |
| **M5** | `src/render/` | Canvas 2D 高性能渲染层 | 价格/NAV/无套利走廊/Ghost 残影主图渲染器、LOB 深度阶梯图渲染器、Neobrutalism Canvas 色板与 DPR 缩放管理 | 不依赖 React、不依赖 Worker；仅消费 `RenderFrame` 与词典标签执行绘图 |
| **M6** | `src/components/neobrutalism/` | Neobrutalism 基础组件库 | 遵循 `ekmas/neobrutalism-components` 令牌与硬阴影交互的通用 UI 原语：`Button`, `Card`, `Slider`, `Badge`, `Switch`, `Progress` | 不含任何金融/游戏业务术语与仿真状态；完全可复用 |
| **M7** | `src/features/sandbox/` + `src/App.tsx` | 单屏实验台编排层 | `useSimulation` 状态 Hook（含 Ghost Curve 录制）、顶栏、KPI 状态条、双画布容器、3 滑块控制坞、实验剧本卡片、事件播报条 | 不直接执行撮合逻辑、不手写 Canvas 绘图细节（委派给 M5） |

### 3.2 模块依赖图（严格无环）

```mermaid
flowchart TD
    M1["M1: src/types (共享数据契约)"]
    M2["M2: src/engine (确定性撮合与多智能体引擎)"]
    M3["M3: src/worker (Worker 调度与 OHLC 帧聚合)"]
    M4["M4: src/scenarios (双视角词典与实验剧本)"]
    M5["M5: src/render (Canvas 2D 双图渲染内核)"]
    M6["M6: src/components/neobrutalism (Neobrutalism UI 原语)"]
    M7["M7: src/features/sandbox + App (单屏实验台编排)"]

    M2 --> M1
    M3 --> M1
    M3 --> M2
    M4 --> M1
    M5 --> M1
    M7 --> M1
    M7 --> M3
    M7 --> M4
    M7 --> M5
    M7 --> M6
```

### 3.3 双线程运行时数据流（Worker ↔ Main Thread）

```mermaid
sequenceDiagram
    participant UI as React 实验台 (M7)
    participant Client as SimWorkerClient (M3)
    participant Worker as sim.worker (M3)
    participant Engine as Simulation (M2)
    participant Canvas as Canvas 渲染器 (M5)

    UI->>Client: init / setParams / loadScenario / injectShock
    Client->>Worker: postMessage(WorkerCommand)
    Worker->>Engine: 更新配置或注入外部价值跳变

    loop 高频仿真步进 (每 16ms 批处理 N 个 tick)
        Worker->>Engine: step() × ticksPerFrame
        Engine-->>Worker: TickResult (成交/盘口/库存/额度/事件)
        Worker->>Worker: ConflationAggregator 合并 OHLC 极值并写入 RingBuffer
    end

    Worker-->>Client: postMessage(FRAME: RenderFrame)
    Client-->>UI: 触发帧回调 (ref 更新画布 + 节流更新 KPI React state)
    UI->>Canvas: render(frame, ghostSeries, labels)
```

> **性能隔离策略**：
> - 高频画布绘制通过 `useRef` 直接驱动 `PriceNavChartRenderer.render()` 与 `OrderBookDepthRenderer.render()`，**绕过 React 虚拟 DOM Diff**，保证 60fps 零卡顿。
> - KPI 数值条、剩余额度条、事件播报条按 10~15Hz 轻量节流同步至 React 状态，避免每帧触发整页 React 重渲染。

---

## 4. 核心数学模型与数值校准规范（M2 引擎详细设计）

为确保 3 个预设实验在 **10~20 秒内 100% 稳定复现目标宏观现象**，所有价格与参数均采用确定性整数刻度体系。

### 4.1 价格刻度与随机性
- **整数 Tick 价格**：`PRICE_SCALE = 10`（1 tick = `0.10` 货币单位）。初始基准价 `INITIAL_PRICE_TICK = 1000`（展示为 `100.0`）。订单簿所有价格键与撮合比较全部采用整数运算，杜绝浮点误差。
- **确定性 PRNG**：`Mulberry32(seed: number)`，提供 `next()`（`[0, 1)`）、`nextGaussian()`（Box-Muller）与 `nextInt(min, max)`。同一 `seed` + 同一参数序列保证逐 tick 状态比特级一致。

### 4.2 限价订单簿（LOB）
- 数据结构：
  - `bids: Map<number, Order[]>`（买盘，按 `priceTick` 降序取最优买价 `bestBid`）
  - `asks: Map<number, Order[]>`（卖盘，按 `priceTick` 升序取最优卖价 `bestAsk`）
  - `orderIndex: Map<number, { side: Side; priceTick: number }>`（支持 O(1) 定位撤单）
- 撮合规则：**价格优先、时间优先（FIFO）**。
  - `placeLimitOrder`：若可跨价成交则先按对手盘最优档位逐笔撮合，剩余数量挂入己方对应价位队列。
  - `placeMarketOrder`：沿对手盘逐档扫单直至成交完毕或对手盘耗尽（对手盘耗尽时触发流动性枯竭事件）。
  - `cancelOrder`：按 `orderId` O(1) 找到价位队列并移除，空队列立即删除以保持最优价准确。
  - 每次成交收取双边/吃单交易摩擦费 `tradeValue * feeRate`，累计计入 `cumulativeFeeSink`（虚拟经济货币回收 Sink 指标）。

### 4.3 隐藏真实价值 $V_t$（外部 NAV / 补丁真实价）
- 每 tick 按均值回归随机游走演化（保留浮点精度用于计算，撮合比较时取整或换算）：
  $$V_{t+1} = V_t + \kappa (V_0 - V_t) + \sigma_V \cdot \varepsilon_t, \quad \varepsilon_t \sim \mathcal{N}(0, 1)$$
  默认 $\kappa = 0.002$、$\sigma_V = 0.65$ ticks/step，并限制在 `[400, 1800]` 合理区间内。
- **外部冲击接口 `injectShock(deltaTicks)`**：手动点击或剧本触发时，瞬间将 $V_t \leftarrow V_t + \Delta$（如 `+35` ticks，即 `+3.5%` 外盘跳空或版本史诗级加强补丁），并抛出 `VALUE_SHOCK` 关键事件。

### 4.4 四类确定性 Bot 状态机

1. **`NoiseBot`（散户 / 普通玩家）**
   - 每 tick 按到达概率 `noiseArrivalProb`（默认 `0.85`）生成 1 笔订单。
   - **买盘情绪偏置 `buyBias`**（默认 `0.58`，实验 1 可设 `0.66`）：`rng.next() < buyBias` 为买单，否则为卖单。该轻度正偏置是“套利阀门锁死 → 持续高溢价”的核心驱动力。
   - 订单类型：45% 为市价单（1~3 手，消耗盘口流动性并制造连续成交价），55% 为限价单（1~4 手，在当前中间价 `midTick` 附近加高斯偏移 $\mathcal{N}(0, 4)$ ticks 挂单，并在超过 45 ticks 后自动老化撤单，防止盘口无限堆积僵尸单）。

2. **`MarketMakerBot`（做市商 / 地精大商）**
   - 追踪自身库存 $q$、近期成交价指数移动波动率 $\hat{\sigma}$ 与订单流毒性 $\text{toxicity}$（近期同方向市价吃单不平衡度的 EMA，范围 `[0, 1]`）。
   - **简化 Avellaneda-Stoikov 保留价与半价差**：
     $$r = s - q \cdot \gamma \cdot \max(\hat{\sigma}^2, 1.0)$$
     $$\delta = \text{clamp}\Big(\text{round}\big(\delta_0 + k_{\text{vol}} \cdot \hat{\sigma} + k_{\text{tox}} \cdot \text{toxicity} + \text{feeTickBuffer}\big),\; 1,\; 28\Big)$$
     其中 $s$ 为当前参考中间价（盘口为空时回退至上一成交价），默认 $\gamma = 0.12$、$\delta_0 = 2$ ticks、$k_{\text{vol}} = 1.4$、$k_{\text{tox}} = 14$。
   - **多档阶梯挂单**：每 2 tick 撤掉旧挂单，围绕 $r$ 在 $r - \delta, r - \delta - 2, r - \delta - 4$ 挂买 1~3 档，在 $r + \delta, r + \delta + 2, r + \delta + 4$ 挂卖 1~3 档（每档 4~6 手）。
   - **库存熔断与撤单保护（闪崩触发器）**：
     - 当 $|q| \ge q_{\max}$（默认 `32`）或 `toxicity >= 0.72` 时，进入冷却期（`cooldownTicks = 12`），**立即撤销全部双边做市挂单**（或仅在减仓侧挂高溢价保护单），并抛出 `MM_WITHDRAW` 关键事件——此时盘口深度瞬间抽空，知情者与散户市价单直接击穿剩余稀薄挂单，砸出闪崩针尖！

3. **`InformedBot`（知情交易者 / 内部消息党）**
   - 活跃概率由用户滑块 **`informedRatio`**（范围 `0.00 ~ 0.60`）直接控制。
   - 读取真实价值 $V_t$ 与当前交易摩擦成本 `feeTicks = round(midTick * feeRate)`：
     - 若 $V_t > \text{bestAsk} + \text{feeTicks} + 1$：下市价买单（数量 `3 ~ 6` 手）扫货；
     - 若 $V_t < \text{bestBid} - \text{feeTicks} - 1$：下市价卖单（数量 `3 ~ 6` 手）砸盘。
   - 知情者持续单边吃单会直接推高做市商的 `toxicity` 指标与单边库存 $|q|$。

4. **`ArbitrageBot`（ETF 授权参与人 AP / 跨区搬砖商人）**
   - 维护剩余套利额度 `arbQuotaRemaining`（由滑块 **`arbValve`** 控制：支持 `0` 到 `100` 及「无限 `Infinity`」模式；在有限模式下可配置初始额度与极慢恢复速率，拖到 `0` 立即归零）。
   - **无套利走廊半宽**：
     $$\text{bandTicks} = \text{round}(V_t \cdot \text{feeRate}) + \text{arbThresholdTicks}$$
     （默认 `arbThresholdTicks = 2` ticks）。
   - 当 `arbQuotaRemaining > 0` 时：
     - 若场内溢价突破上沿（$\text{bestBid} > V_t + \text{bandTicks}$）：下市价卖单砸盘平抑溢价（申购 ETF 卖到二级市场 / 跨区运货来卖），扣减对应成交量的 `arbQuotaRemaining`；
     - 若场内折价跌破下沿（$\text{bestAsk} < V_t - \text{bandTicks}$）：下市价买单托底平抑折价，扣减额度。
   - 当额度从 $>0$ 跌至 `0` 时，抛出 `ARB_QUOTA_DEPLETED` 关键事件；后续即使溢价飙升至 +10% 以上也停止动作。

---

## 5. Neobrutalism 视觉与单屏交互设计（M5 + M6 + M7）

严格遵循 [`ekmas/neobrutalism-components`](https://github.com/ekmas/neobrutalism-components) 风格：高对比度纯黑粗边框（`2px solid #000`）、无模糊硬偏移阴影（`4px 4px 0px 0px #000`）、高饱和色块与「按压时位移吃掉阴影」的机械触感。

### 5.1 CSS 视觉令牌规范（Tailwind CSS v4 `@theme inline`）

```css
:root {
  --background: #f4f0e6;          /* 暖纸感米白画布底色 */
  --secondary-background: #ffffff; /* 卡片/图表面板纯白底色 */
  --foreground: #000000;          /* 主文字纯黑 */
  --main: #ffdc58;                /* 主强调色：电光黄 */
  --main-foreground: #000000;
  --accent-blue: #60a5fa;         /* 套利 / NAV 净值天蓝 */
  --accent-green: #4ade80;        /* 买盘 / 正常阀门薄荷绿 */
  --accent-red: #ff6b6b;          /* 卖盘 / 溢价告警 / 熔断珊瑚红 */
  --accent-violet: #c084fc;       /* 摩擦 / 交易税紫 */
  --border: #000000;
  --ring: #000000;
  --radius-base: 6px;
  --box-shadow-x: 4px;
  --box-shadow-y: 4px;
  --shadow: var(--box-shadow-x) var(--box-shadow-y) 0px 0px var(--border);
}
```

- **交互动效**：所有可点击 `Button` / 剧本卡片使用 `border-2 border-border rounded-base shadow-shadow transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#000] active:translate-x-boxShadowX active:translate-y-boxShadowY active:shadow-none`。
- **Canvas 一致性**：Canvas 图表网格线、无套利走廊、买/卖阶梯柱均复用同一套 Neobrutalism 色值（硬黑描边 + 高饱和填充 + 等宽数字字体 `JetBrains Mono` / `ui-monospace`），确保图表面板与 UI 控件浑然一体。

### 5.2 单屏布局结构（1280×800 及以上一屏完整可见）

```text
+-------------------------------------------------------------------------+
| [顶栏 HeaderBar] 标题 | [金融 ETF <-> 游戏交易行 开关] | 3个实验剧本按钮 |
+-------------------------------------------------------------------------+
| [KPI 状态条] 实时溢价率 | 买卖价差 | 做市商库存(进度条) | 套利阀门(灯+额) |
+---------------------------------------------+---------------------------+
|                                             |                           |
|  [主图 PriceNavChart (约 68% 宽)]           | [辅图 OrderBookDepth 32%] |
|  - 场内成交价实线 (含 OHLC 极值针尖)         | - 上红卖盘 / 下绿买盘阶梯  |
|  - 外部真实价值 V_t 虚线                     | - 色深区分做市商 vs 散户   |
|  - 灰色半透明「无套利走廊」带宽              | - 中间 Spread 标注条      |
|  - 溢价/折价面积着色 + Ghost 残影虚线        | - 成交闪烁脉冲 & 撤单退潮  |
|  - 竖向事件标牌 (额度归零/做市商撤单/跳变)    |                           |
+---------------------------------------------+---------------------------+
| [事件播报条 EventTicker] 滚动/最新 1 行微事件解读（自动随双视角切换文案） |
+-------------------------------------------------------------------------+
| [底栏控制坞 ControlDock]                                                 |
|  滑块1: 套利阀门(0~100/∞) | 滑块2: 交易摩擦(0~5%) | 滑块3: 知情占比(0~60%) |
|  [播放/暂停] [重置] [倍速 1x/2x/5x] [Seed#42 锁定] [记录残影对比] [冲击!]  |
+-------------------------------------------------------------------------+
```

---

## 6. 项目目录结构

```text
market-microstructure/
├── docs/
│   ├── DESIGN.md                        # 本设计文档
│   └── EXECUTION.md                     # 执行文档（任务拆解 + 独立验收 + DAG）
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts                       # base: './'，支持直接部署 GitHub Pages
├── vitest.config.ts
├── README.md
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── styles/
    │   └── neobrutalism.css             # Tailwind v4 @theme inline + 视觉令牌
    ├── lib/
    │   └── cn.ts                        # clsx + tailwind-merge 工具
    ├── types/                           # [M1] 共享数据契约
    │   ├── simulation.ts
    │   ├── worker.ts
    │   ├── scenario.ts
    │   └── index.ts
    ├── engine/                          # [M2] 纯确定性撮合与多智能体引擎
    │   ├── prng.ts
    │   ├── orderbook.ts
    │   ├── valueProcess.ts
    │   ├── bots.ts
    │   ├── simulation.ts
    │   ├── index.ts
    │   └── __tests__/
    │       ├── orderbook.test.ts
    │       └── simulation.test.ts
    ├── worker/                          # [M3] Web Worker 与 OHLC 帧聚合
    │   ├── conflation.ts
    │   ├── sim.worker.ts
    │   ├── client.ts
    │   ├── index.ts
    │   └── __tests__/
    │       └── conflation.test.ts
    ├── scenarios/                       # [M4] 双视角词典与预设实验剧本
    │   ├── perspectives.ts
    │   ├── presets.ts
    │   ├── index.ts
    │   └── __tests__/
    │       └── scenarios.test.ts
    ├── render/                          # [M5] Canvas 2D 渲染内核
    │   ├── theme.ts
    │   ├── priceChart.ts
    │   ├── orderBookChart.ts
    │   ├── index.ts
    │   └── __tests__/
    │       └── render.test.ts
    ├── components/
    │   └── neobrutalism/                # [M6] Neobrutalism UI 原语
    │       ├── Button.tsx
    │       ├── Card.tsx
    │       ├── Slider.tsx
    │       ├── Badge.tsx
    │       ├── Switch.tsx
    │       ├── Progress.tsx
    │       ├── index.ts
    │       └── __tests__/
    │           └── components.test.tsx
    └── features/
        └── sandbox/                     # [M7] 单屏实验台编排
            ├── useSimulation.ts
            ├── HeaderBar.tsx
            ├── KpiStrip.tsx
            ├── EventTicker.tsx
            ├── ChartPanel.tsx
            ├── OrderBookPanel.tsx
            ├── ControlDock.tsx
            ├── ScenarioCards.tsx
            ├── SandboxPage.tsx
            └── index.ts
```

---

## 7. 验收目标

所有交付物必须满足以下五大维度可量化验收目标：

### 7.1 功能验收（F）
- **F1（双视角无缝切换）**：点击顶部切换按钮，页面所有标题、KPI 标签、滑块名称、图表图例与事件播报即时在「金融 ETF」与「游戏交易行」间切换，且**不重置当前仿真 tick 与盘口状态**。
- **F2（3 个预设剧本一键运行）**：点击「阀门锁死」「摩擦相变」「毒性流闪崩」任意剧本卡片，自动加载对应参数、重置并启动仿真，在 15 秒内肉眼清晰呈现该剧本预期现象。
- **F3（3 核心滑块实时生效）**：仿真运行中拖动「套利阀门」「交易摩擦」「知情者占比」任意滑块，Worker 在下一个 tick 即时生效且无明显卡顿。
- **F4（同种子残影对比 Ghost Curve）**：支持记录当前价格曲线为残影基线，修改单个滑块后同种子重置重跑，主图同时渲染半透明基线残影与新实时曲线。
- **F5（播放控制与冲击注入）**：支持播放/暂停、重置、倍速（`1x` / `2x` / `5x`）、修改随机种子以及手动点击「注入外部冲击」使 $V_t$ 阶跃跳变。

### 7.2 确定性与微观机制验收（M）
- **M1（100% 确定性复现）**：相同 `seed` 与参数运行 500 ticks，两次结果的最终价格、NAV、做市商库存、剩余额度与成交笔数**完全相等**。
- **M2（套利阀门锁死 → 持久溢价）**：在默认正买盘偏置下，对比 `arbValve = Infinity` 与 `arbValve = 0` 运行 400 ticks：`arbValve = 0` 的平均溢价率显著高于无限阀门组（差值 `> 1.5%`）。
- **M3（交易摩擦相变）**：对比 `feeRate = 0%` 与 `feeRate = 4%` 运行 400 ticks：高摩擦组无套利走廊显著更宽、套利触发次数更少，且 `cumulativeFeeSink > 0`。
- **M4（逆向选择与闪崩）**：在 `informedRatio = 0.45` 下注入 `-45` ticks 负向价值跳变，必须在 60 ticks 内观测到：价差扩大至初始值的 `>= 2x`，且至少触发 1 次 `MM_WITHDRAW` 做市商撤单事件。
- **M5（LOB 撮合不变量）**：任意时刻订单簿满足 `bestBid < bestAsk`（不存在未撮合交叉盘），且 O(1) 撤单后订单总数严格递减、空档位自动清除。

### 7.3 架构解耦与性能验收（P）
- **P1（引擎零前端依赖）**：`src/engine/` 目录内不得出现 `window`、`document`、`react`、`Worker` 引用，所有引擎测试在纯 Node 环境下通过。
- **P2（极值保留 Conflation）**：当 1 帧合并 20 个 tick 且中间第 7 个 tick 出现闪崩低点时，`OhlcPoint.low` 必须精确保留该极值，不被采样点抹平。
- **P3（60fps 解耦渲染）**：5x 倍速高频仿真运行时，主线程 Canvas 绘制无报错、页面交互（拖动滑块、切视角）无阻塞。

### 7.4 视觉与风格验收（U）
- **U1（Neobrutalism 一致性）**：核心卡片、按钮、滑块手柄、开关均具备 `2px` 实黑边框、无模糊硬投影（`4px 4px 0 #000`）及按钮按压位移反馈。
- **U2（单屏可用性）**：在 `1440×900` 桌面视口下，顶栏、KPI 条、双主图、事件播报与 3 滑块控制坞完整落在一屏内，无明显横向滚动条。

### 7.5 工程构建与部署验收（B）
- **B1（零错误检查）**：`npx tsc --noEmit` 退出码为 `0`；`npx vitest run` 全部测试用例通过。
- **B2（纯静态构建）**：`npm run build` 成功生成 `dist/`，且 `vite.config.ts` 配置 `base: './'`，静态托管至任意子路径或 GitHub Pages 均可正常加载 Web Worker 与样式资源。
