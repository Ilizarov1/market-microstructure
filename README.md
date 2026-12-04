# 市场微观结构沙盒 · Market Microstructure Sandbox

> **中文** | [English](./README.en.md)

![Market Microstructure Sandbox Demo (中文)](./assets/demo.zh.gif)

一个把 **QDII ETF 场内微观结构** 与 **经典网游拍卖行（强化石 + 官方限购补货）** 放在同一套机制上对照的可交互沙盒（支持 **中文 / English** 一键切换）：
外生真实价值随机游走、限价盘口、做市商/倒爷库存与撤单、申赎套利/限购补货、交易摩擦与知情/泄密交易者。
拖动三个阀门，就能在 30 秒内亲眼看到溢价脱锚、走廊相变、盘口枯竭与流动性闪崩。

- **中英双语 + 双视角同构**：支持 `中文 / EN` 一键切换，且 `finance`（QDII ETF / AP 套利额度）与 `game`（网游拍卖行 / 官方商城每日限购补货）共享同一个确定性引擎与同一组参数，切换不重置仿真状态。
- **确定性可复现**：种子化 PRNG（Mulberry32）+ 固定 tick 推进顺序，同一 `seed` 与参数必然得到完全一致的轨迹；「定格残影」可保留基线曲线做单变量因果对照。
- **60fps 线程解耦**：撮合与多智能体仿真运行在 Web Worker，通过 OHLC 极值保留批处理（Conflation）直接驱动 Canvas 2D 渲染，React 仅以 ~100ms 节流同步 KPI 与事件播报。

---

## 三个预设实验剧本

| 剧本 | 核心变量设定 | 观察现象 |
| --- | --- | --- |
| **阀门锁死 / 限购售罄** | AP 套利额度（QDII 外汇额度）= `18` 且关闭无限模式，`buyBias = 0.66` | 额度打光触发 `额度耗尽!` 后套利停摆，场内/拍卖行价甩开净值/原价炸出持续红色溢价区；重新调大额度会触发 `套利重启!` |
| **摩擦相变 / 高税相变** | 手续费 / 拍卖行税 `feeRate` 拉到 `3.5%` | 浅蓝「无套利走廊」肉眼可见地变宽，套利成交显著变稀，累计货币回收 Sink 持续上升 |
| **毒性闪崩 / 泄密闪崩** | 知情/泄密党占比 `45%`，第 `45` tick 注入 `-4.5%` 价值跳空 | 知情者单边砸盘推高毒性与库存，做市商/倒爷拉宽价差并熔断撤单，盘口瞬间抽空砸出闪崩针尖 |

另附 **自由沙盒** 作为默认入口（无限额度、低摩擦），配套 4 步聚光灯新手导览、`0.5x / 1x / 2x / 5x` 倍速控制、单步 `+1 tick` 及手动 `±3.5%` 外生冲击注入。

---

## 核心数学模型与底层原理

### 1. 为什么 ETF 与网游拍卖行在底层完全同构？

金融市场微观结构与多人游戏虚拟经济都不研究静态供需曲线，而是研究**在具体撮合规则、信息不对称、交易摩擦与供给阀门约束下，异质参与者如何涌现出价格、价差、溢价与崩盘**：

| 微观结构理论 | 金融 ETF 视角 | 网游拍卖行视角 | 本沙盒核心机制 |
| --- | --- | --- | --- |
| **限价订单簿（LOB）** | 纳斯达克 / A 股 ETF 连续竞价盘口 | 全玩家求购单 / 出售单挂单簿 | 整数 Tick 价格优先、时间优先撮合 + $O(1)$ 撤单 |
| **逆向选择（Glosten-Milgrom 1985）** | 知情交易者提前获知外盘波动收割做市商 | 测试服泄密党提前得知加强/削弱抢跑扫货 | 带符号订单流毒性 $\tau_t$ 驱动买卖价差动态扩张 |
| **库存风险（Avellaneda-Stoikov 2008）** | 做市商多头/空头压仓过重时偏移报价甚至撤单 | 倒爷压货过多怕版本砸手里降价出清或跑路 | 保留价按库存线性偏移 + 库存/毒性双熔断撤单 |
| **套利边界与货币回收（Limits to Arbitrage / Sink）** | QDII 外汇额度锁死导致开放式 ETF 退化为封闭盘；手续费摩擦 | 官方商城每日限购售罄导致黄牛溢价失控；拍卖行税回收金币 | 无套利走廊 $[V_t - B_t, V_t + B_t]$ + 有限套利额度 $Q_t$ |

---

### 2. 整数 Tick 订单簿与交易税 Sink

- **离散整数价格刻度**：内部所有价格均使用整数 tick（`PRICE_SCALE = 10`，即 `1 tick = 0.10` 价格单位；初始基准 `1000` 展示为 `100.0`，合法区间 `[400, 1800]`），彻底杜绝浮点精度漂移。
- **撮合不变量**：严格按**价格优先、时间优先（FIFO）**撮合限价单与市价单；通过 `orderIndex` 哈希表实现 $O(1)$ 定位撤单并在队列清空时立即删除价位档，任意时刻保证无交叉盘（$\text{bestBid} < \text{bestAsk}$）。
- **交易摩擦回收（Fee Sink）**：每笔成交 $(p_i, q_i)$ 按摩擦率 $f \in [0, 0.05]$ 计提交易税，持续累计为虚拟经济货币销毁量（Sink）：
  $$\text{FeeSink}_t = \sum_{i \le t} \frac{p_i}{10} \cdot q_i \cdot f$$

---

### 3. 隐藏真实价值演化（均值回归随机游走 + 阶跃冲击）

外部真实价值 $V_t$（ETF 外部净值 NAV / 游戏道具真实估值）按离散 Ornstein-Uhlenbeck 均值回归过程演化：

$$V_{t+1} = \operatorname{clamp}\!\Big(V_t + \kappa (V_0 - V_t) + \sigma_V \varepsilon_t,\; 450,\; 1750\Big), \qquad \varepsilon_t \sim \mathcal{N}(0, 1)$$

- 默认参数：$V_0 = 1000$、均值回归强度 $\kappa = 0.002$、单步波动 $\sigma_V = 0.65\text{ ticks}$。
- **外生冲击**：点击冲击按钮或触发剧本定时冲击时，瞬间施加阶跃跳变 $V_t \leftarrow V_t + \Delta$（如 $\pm 35$ ticks 或实验 3 的 $-45$ ticks）并广播 `VALUE_SHOCK` 事件。
- **100% 确定性随机源**：所有随机数均由 32-bit 确定性 PRNG **Mulberry32**（配合 Box-Muller 变换生成正态样本）驱动，确保相同 `seed` 与参数下逐 tick 比特级复现。

---

### 4. 四类确定性 Bot 状态机

为了保证因果实验稳定且可复现，仿真器**绝不引入 LLM 进入撮合循环**，每个 tick 严格按固定顺序推进：

```text
价值演化 V_t → 做市商刷新/熔断 → 散户下单 → 知情者扫单 → 套利商平抑 → 汇总成交回馈做市商
```

#### ① 散户 / 普通玩家（`NoiseBot`）
- 每 tick 以到达概率 $p_{\text{arr}} = 0.85$ 下 1 笔订单；按买盘情绪偏置 $p_{\text{buy}} = \text{buyBias}$（默认 `0.58`，实验 1 为 `0.66`）决定方向。
- **45% 市价单**（1~3 手，消耗盘口流动性、制造连续成交）；**55% 限价单**（1~4 手，挂单价 $p = \operatorname{round}(s_t + \mathcal{N}(0, 4^2))$，超过 45 ticks 自动老化清理以防僵尸单堆积）。
- 轻度正向 `buyBias` 模拟现实中“资金涌入抢购热门 ETF / 强化石”的需求压力：套利阀门打开时被 AP 稳稳压住，阀门一关立刻化为持久溢价。

#### ② 做市商 / 倒爷（`MarketMakerBot` — 简化 Avellaneda-Stoikov + 毒性熔断）
做市商在每个 tick 结束后根据全部成交更新三项核心状态：

1. **带符号订单流毒性（Signed Order-Flow Toxicity，借鉴 VPIN / OFI）**：
   先计算本 tick 主动买卖净失衡度 $I_t = \frac{V^{\text{buy}}_t - V^{\text{sell}}_t}{V^{\text{buy}}_t + V^{\text{sell}}_t} \in [-1, 1]$，再按成交规模自适应权重（大单 $\ge 4$ 手取 $\alpha = 0.28$，小单取 $\alpha = 0.12$）做带符号 EMA 平滑并取绝对值：
   $$\bar{I}_t = (1 - \alpha)\bar{I}_{t-1} + \alpha I_t, \qquad \tau_t = |\bar{I}_t| \in [0, 1]$$
   > 正常来回买卖时正负相互抵消，$\tau_t \approx 0$；只有遇到持续单边知情扫货或大额套利砸盘时，$\tau_t$ 才会快速攀升。

2. **指数移动波动率**：
   $$\hat{\sigma}_t = \operatorname{clamp}\!\Big(0.75\hat{\sigma}_{t-1} + 0.25\max(1, |\Delta p_t|),\; 1,\; 4\Big)$$

3. **保留价与动态半价差（Avellaneda-Stoikov 2008 + Glosten-Milgrom 1985）**：
   $$r_t = s_t - \operatorname{clamp}\!\Big(q_t \cdot \gamma \cdot \max(\hat{\sigma}_t^2, 1),\; -60,\; 60\Big), \qquad \gamma = 0.12$$
   $$\delta_t = \operatorname{clamp}\!\Big(\operatorname{round}\big(2 + 1.4\hat{\sigma}_t + 14\tau_t + 0.5 s_t f\big),\; 1,\; 28\Big)$$
   - 当多头库存 $q_t > 0$（买太多压货）时，$r_t < s_t$，买卖双边报价整体下移加速出货；空头 $q_t < 0$ 时整体上移补货。
   - 每 2 tick 或单边盘口缺失时，围绕 $r_t$ 在 $r_t \pm \delta_t,\; r_t \pm (\delta_t+2),\; r_t \pm (\delta_t+4)$ 挂出 3 档阶梯双边限价单（数量 `5 / 5 / 4` 手，并保证买价严格低于卖价避免自成交）。

4. **风控熔断与闪崩机制**：
   - 当库存越界 $|q_t| \ge 32$ **或** 订单流毒性 $\tau_t \ge 0.65$ 时，做市商立即撤销全部挂单（抛出 `MM_WITHDRAW`），进入 `12` tick 冷却期（冷却期按 `3` 手/tick 在场外逐步对冲减仓，防止库存棘轮锁死；冷却结束后带 `8` tick 恢复宽限期重返盘口并抛出 `MM_RECOVER`）。
   - 做市商撤单瞬间，盘口深度骤空，后续市价单直接击穿稀薄散户挂单，形成肉眼可见的**流动性枯竭与闪崩针尖**。

#### ③ 知情交易者 / 泄密党（`InformedBot`）
- 每 tick 以滑块参数 $p_{\text{inf}} \in [0, 0.60]$ 活跃，可读取隐藏真实价值 $V_t$，计算单边摩擦成本 $c_{\text{fee}} = \operatorname{round}(V_t \cdot f)$：
  - 若 $V_t > \text{bestAsk} + c_{\text{fee}} + 1$：市价买入 `3 ~ 6` 手扫货；
  - 若 $V_t < \text{bestBid} - c_{\text{fee}} - 1$：市价卖出 `3 ~ 6` 手砸盘。
- 持续单边吃单会同时推高做市商的毒性 $\tau_t$ 与反向库存 $|q_t|$，迫使价差成倍拉宽直至触发撤单。

#### ④ 套利机构 AP / 限购搬砖商（`ArbitrageBot` — Limits to Arbitrage）
- **无套利走廊半宽**：
  $$B_t = \operatorname{round}(V_t \cdot f) + 2 \text{ ticks}$$
  即主图上的浅蓝色带宽 $[V_t - B_t,\; V_t + B_t]$。价格位于走廊内时，扣除摩擦成本后无利可图，套利者不动作。
- 当剩余额度 $Q_t > 0$（或无限模式）且价格突破走廊时：
  - **溢价突破**（$\text{bestBid} > V_t + B_t$）：下市价卖单 $\min(8, Q_t)$ 手砸盘平抑溢价（申购 ETF 卖到场内 / 从官方商城原价进货卖到拍卖行），按实际成交量扣减 $Q_t$；
  - **折价突破**（$\text{bestAsk} < V_t - B_t$）：下市价买单 $\min(8, Q_t)$ 手托底折价并扣减 $Q_t$。
- **阀门相变事件**：$Q_t$ 跌至 `0` 的瞬间广播 `ARB_QUOTA_DEPLETED`（开放式 ETF 退化为封闭式基金，溢价彻底脱锚）；当用户重新调大额度或切回无限模式时，广播 `ARB_RESUMED`，套利机构重新进场压回溢价。

---

### 5. 高频极值保留聚合（OHLC Conflation）

在 `5x` 倍速或高频步进下，Web Worker 每 16ms 批处理多个 tick 合并为一根 `OhlcPoint` 推给主线程 Canvas 2D。聚合时将整批所有 tick 的 `lastPriceTick` **以及全部成交流水 `trade.priceTick`** 一同纳入极值计算：

$$\text{high} = \max_{k}(p_k, p^{\text{trade}}_k), \qquad \text{low} = \min_{k}(p_k, p^{\text{trade}}_k)$$

并在主图上叠加竖向极值影线，确保哪怕只持续 1 个 tick 的闪崩低点也不会被帧采样抹平。

---

## 快速启动

要求 Node.js 20+。

```bash
npm install
npm run dev
```

其他常用命令：

```bash
npm run typecheck  # tsc --noEmit
npm test           # 运行全部单元测试
npm run build      # 生产构建
npm run preview    # 预览构建产物
```

## 目录速览

```text
src/
  types/            共享数据契约与 Worker 协议
  engine/           确定性仿真内核（PRNG、整数 Tick 订单簿、价值过程、4 类 Bot）
  worker/           Web Worker 客户端、OHLC 极值环形缓冲与仿真主循环
  scenarios/        中英双语 × 双视角词典与 4 个预设剧本
  render/           Canvas 2D 价格/走廊图与盘口深度阶梯渲染器
  components/       Neobrutalism 基础 UI 原语
  features/sandbox/ 单屏仿真台编排、4 步聚光灯导览与控制坞
```

更多架构与设计细节见 [`docs/DESIGN.md`](docs/DESIGN.md)，多 Agent 任务拆解与验收标准见 [`docs/EXECUTION.md`](docs/EXECUTION.md)。
