# 市场微观结构沙盒 · Market Microstructure Sandbox

> **中文** | [English](./README.en.md)

![Market Microstructure Sandbox Demo (中文)](./assets/demo.zh.gif)

一个把 **QDII ETF 场内微观结构** 与 **经典网游拍卖行（强化石 + 官方限购补货）** 放在同一套机制上对照的可交互沙盒（支持 **中文 / English** 一键切换）：
外生真实价值随机游走、限价盘口、做市商/倒爷库存与撤单、申赎套利/限购补货、交易摩擦与知情/泄密交易者。
拖动三个阀门，就能看到溢价脱锚、盘口枯竭、流动性闪崩等连锁反应。

- **中英双语 + 双视角同构**：支持 `中文 / EN` 一键切换，且 `finance`（QDII ETF / AP 套利额度）与 `game`（网游拍卖行 / 官方商城每日限购补货）共享同一个确定性引擎与同一组参数，切换不重置仿真状态。
- **确定性可复现**：种子化 PRNG + 固定 tick 推进，同一 `seed` 与参数必然得到同一条轨迹；「定格残影」可把当前曲线留作同种子对照。
- **高频与 UI 解耦**：仿真跑在 Web Worker，OHLC 帧按窗口聚合后以 60fps 直接推给 Canvas，React 只按 ~100ms 节流接收 KPI 与事件。

## 三个预设实验剧本

| 剧本 | 变量 | 观察点 |
| --- | --- | --- |
| **阀门锁死 / 限购售罄** | AP 套利额度（QDII 外汇额度）18 点且非无限 | 额度打光后套利停摆，场内/拍卖行价甩开净值/原价一路飙升 |
| **摩擦相变 / 高税相变** | 手续费 / 拍卖行税拉到 3.5% | 无套利走廊变宽，套利成交变稀，价格偏离更难被抹平 |
| **毒性闪崩 / 泄密闪崩** | 知情/泄密党 45%，第 45 tick 突发跳空 | 做市商/倒爷被收割后撤单，价差骤增、盘口被抽空 |

另附 **自由沙盒** 作为默认入口：无限额度、低摩擦，适合自由拖动滑块与注入 ±3.5% 外生冲击。

## 本地开发

要求 Node.js 20+。

```bash
cd market-microstructure
npm install

npm run dev        # 启动 Vite 开发服务器
npm run typecheck  # tsc --noEmit
npm test           # vitest run（引擎 / 剧本 / 渲染 / 组件 / 帧聚合）
npm run build      # 类型检查 + vite build，产出 dist/
npm run preview    # 本地预览生产构建
```

## 部署到 GitHub Pages

`vite.config.ts` 已设置 `base: './'`，构建产物中的资源全部为 `./assets/...` 相对路径，
因此可以直接把 `dist/` 放到任意静态托管路径下，无需改写仓库子路径。

```bash
npm run build
npx gh-pages -d dist   # 或手动把 dist/ 内容推到 gh-pages 分支
```

使用 GitHub Actions 时，构建后上传 `dist` 作为 Pages artifact 即可；项目页与用户页都无需额外配置 `base`。

## 目录速览

```text
src/
  engine/     确定性仿真内核（PRNG、订单簿、价值过程、机器人）
  worker/     Web Worker 客户端、OHLC 帧聚合与仿真入口
  scenarios/  双视角词典与预设剧本
  render/     Canvas 2D 价格图 / 盘口深度图渲染器
  components/ Neobrutalism UI 原语
  features/sandbox/  单屏仿真台（状态编排 + 顶栏 / KPI / 图表 / 播报 / 控制坞）
```

更多设计细节见 [`docs/DESIGN.md`](docs/DESIGN.md)，任务拆解与验收标准见 [`docs/EXECUTION.md`](docs/EXECUTION.md)。
