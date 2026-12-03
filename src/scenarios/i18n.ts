import type {
  Locale,
  PerspectiveCopy,
  PerspectiveId,
  ScenarioId,
  TourStepCopy,
  UiCopy,
} from '../types/scenario';
import { PERSPECTIVES, PERSPECTIVES_EN } from './perspectives';
import { SCENARIO_PRESETS } from './presets';

/**
 * 国际化词典层：`zh` 直接复用既有中文词典，`en` 逐字段对齐。
 * 所有文案都必须非空，且不得依赖 engine / worker / react。
 */

/** 全部非视角专属的通用 UI 文案。 */
export const UI_COPY: Record<Locale, UiCopy> = {
  zh: {
    docTitle: 'QDII ETF × 网游拍卖行 · 市场微观结构沙盒',
    howToRead: '怎么看？',
    howToReadTitle: '打开 4 步界面读图与操作指引',
    dualViewLabel: '双视角',
    perspectiveSwitchAria: '切换金融 ETF / 游戏交易行双世界观',
    languageSwitchAria: '切换中文 / English',
    watchHereBadge: '现在看这里',
    kpiSectionAria: '关键指标',
    scenariosSectionAria: '实验剧本',
    controlsSectionAria: '控制坞',
    eventsSectionAria: '事件播报',
    statusAlert: '告警',
    statusCalm: '平稳',
    mmWithdrawnBadge: '已撤单',
    waitingFrame: '等待仿真帧…',
    waitingOrderBook: '等待盘口快照…',
    eventPendingBadge: '待命',
    eventPendingHint:
      '暂无关键微观事件 · 拖动滑块或注入冲击，观察盘口与溢价的连锁反应',
    limitedMode: '限量模式',
    play: '播放',
    pause: '暂停',
    playTitle: '继续仿真',
    pauseTitle: '暂停仿真',
    stepOnce: '单步',
    stepOnceTitle: '暂停并向前推进 1 个 tick，方便逐帧细看',
    reset: '重置',
    resetTitle: '重置仿真',
    speedAria: '倍速',
    advancedTools: '进阶对照',
    advancedToolsTitle: '展开/收起随机种子与残影对照工具',
    seedDecAria: 'Seed 减一',
    seedIncAria: 'Seed 加一',
    randomSeed: '换种',
    randomSeedTitle: '随机换种',
    captureGhost: '定格残影',
    captureGhostTitle: '定格当前曲线作为残影',
    clearGhost: '清除残影',
    clearGhostTitle: '清除残影',
    spreadHelpAria: 'Spread 价差说明',
    kpiHelpSuffix: '说明',
    tourDialogAria: '新手界面导览',
    tourCloseAria: '关闭导览',
    tourSkip: '跳过',
    tourPrev: '上一步',
    tourNext: '下一步',
    tourStartExp1: '直接开始实验 1',
  },
  en: {
    docTitle: 'QDII ETF × MMO Auction House · Market Microstructure Sandbox',
    howToRead: 'How to read?',
    howToReadTitle: 'Open the 4-step guide to reading and operating the interface',
    dualViewLabel: 'Dual View',
    perspectiveSwitchAria: 'Switch between the Finance ETF and Game Auction House worldviews',
    languageSwitchAria: 'Switch language between Chinese and English',
    watchHereBadge: 'Watch Here',
    kpiSectionAria: 'Key Metrics',
    scenariosSectionAria: 'Experiment Scenarios',
    controlsSectionAria: 'Control Dock',
    eventsSectionAria: 'Event Feed',
    statusAlert: 'Alert',
    statusCalm: 'Calm',
    mmWithdrawnBadge: 'Quotes Pulled',
    waitingFrame: 'Waiting for simulation frames…',
    waitingOrderBook: 'Waiting for order-book snapshot…',
    eventPendingBadge: 'Standby',
    eventPendingHint:
      'No key microstructure event yet · Drag a slider or inject a shock and watch the order book and premium react',
    limitedMode: 'Limited',
    play: 'Play',
    pause: 'Pause',
    playTitle: 'Resume simulation',
    pauseTitle: 'Pause simulation',
    stepOnce: 'Step',
    stepOnceTitle: 'Pause and advance one tick to inspect frame by frame',
    reset: 'Reset',
    resetTitle: 'Reset simulation',
    speedAria: 'Playback speed',
    advancedTools: 'Advanced',
    advancedToolsTitle: 'Show or hide the seed and ghost comparison tools',
    seedDecAria: 'Seed minus one',
    seedIncAria: 'Seed plus one',
    randomSeed: 'New Seed',
    randomSeedTitle: 'Randomize the seed',
    captureGhost: 'Capture Ghost',
    captureGhostTitle: 'Freeze the current curve as a ghost overlay',
    clearGhost: 'Clear Ghost',
    clearGhostTitle: 'Clear the ghost overlay',
    spreadHelpAria: 'Spread explanation',
    kpiHelpSuffix: ' explanation',
    tourDialogAria: 'Beginner interface tour',
    tourCloseAria: 'Close tour',
    tourSkip: 'Skip',
    tourPrev: 'Back',
    tourNext: 'Next',
    tourStartExp1: 'Start Experiment 1',
  },
};

export function getUiCopy(locale: Locale): UiCopy {
  return UI_COPY[locale];
}

/** 中英双语世界观词典；`zh` 直接复用既有 `PERSPECTIVES`。 */
export const PERSPECTIVES_BY_LOCALE: Record<
  Locale,
  Record<PerspectiveId, PerspectiveCopy>
> = {
  zh: PERSPECTIVES,
  en: PERSPECTIVES_EN,
};

export function getPerspectiveCopy(
  perspective: PerspectiveId,
  locale: Locale = 'zh',
): PerspectiveCopy {
  return PERSPECTIVES_BY_LOCALE[locale][perspective];
}

interface ScenarioCardCopy {
  name: string;
  badge: string;
  summary: string;
  watchFor: string;
}

const ZH_SCENARIO_COPY = SCENARIO_PRESETS.reduce(
  (acc, preset) => {
    acc[preset.id] = preset.copy;
    return acc;
  },
  {} as Record<ScenarioId, Record<PerspectiveId, ScenarioCardCopy>>,
);

/** 中英双语剧本卡片文案。 */
export const SCENARIO_COPY_BY_LOCALE: Record<
  Locale,
  Record<ScenarioId, Record<PerspectiveId, ScenarioCardCopy>>
> = {
  zh: ZH_SCENARIO_COPY,
  en: {
    valve_lock: {
      finance: {
        name: 'Valve Lock',
        badge: 'Limited Quota',
        summary:
          'Start with 18 points of AP arbitrage quota (QDII FX quota) and watch the premium explode the moment it runs dry.',
        watchFor:
          'Watch the premium: once the quota hits zero, the on-exchange price breaks away from NAV and never looks back.',
      },
      game: {
        name: 'Sold Out',
        badge: 'Limited Restock',
        summary:
          'The shop sells only 18 stones a day — watch scalper prices take off the moment they are gone.',
        watchFor:
          'Watch the scalper premium: once the daily quota hits zero, auction prices break away from the official reference price and keep climbing.',
      },
    },
    friction_phase: {
      finance: {
        name: 'Friction Phase Shift',
        badge: 'High Fees',
        summary:
          'Crank the fee to 3.5% and watch the no-arbitrage corridor widen as fills dry up.',
        watchFor:
          'Compare corridor width with the AP fill count: the higher the friction, the harder arbitrage struggles to swallow the deviation.',
      },
      game: {
        name: 'Tax Phase Shift',
        badge: 'Heavy Fees',
        summary:
          'Crank the auction house fee to 3.5% and watch flipping become unprofitable as trading goes quiet.',
        watchFor:
          'Compare the width of the pale-blue no-profit zone with gold recycled: the higher the tax, the less flippers bother to arbitrage at fair value.',
      },
    },
    toxic_crash: {
      finance: {
        name: 'Toxic Flash Crash',
        badge: 'Insider Shock',
        summary:
          '45% informed flow; at tick 45 the overseas market gaps down 4.5% — watch the market maker pull quotes and the book flash-crash.',
        watchFor:
          'Watch the spread and the market maker state: once quotes are pulled, the book is swept empty in an instant.',
      },
      game: {
        name: 'Leak Flash Crash',
        badge: 'Patch Nerf',
        summary:
          '45% test-server leakers; at tick 45 the nerf news leaks — watch flippers pull their listings and smash through the book.',
        watchFor:
          'Watch the spread and the flipper stockpile: once flippers bolt and pull their listings, the auction house book is swept empty in an instant.',
      },
    },
    free_sandbox: {
      finance: {
        name: 'Free Sandbox',
        badge: 'Default Params',
        summary:
          'Unlimited quota plus low friction — drag the three sliders yourself for single-variable comparisons.',
        watchFor:
          'Capture a ghost first, then change only one parameter and rerun to compare the two trajectories.',
      },
      game: {
        name: 'Free Sandbox',
        badge: 'Default Params',
        summary:
          'Unlimited shop restock plus low fees — drag the three sliders yourself for controlled experiments.',
        watchFor:
          'Try dragging slider 1 (restock quota) to 0 and watch auction house prices take off.',
      },
    },
  },
};

export function getScenarioCopy(
  id: ScenarioId,
  perspective: PerspectiveId,
  locale: Locale = 'zh',
): ScenarioCardCopy {
  return SCENARIO_COPY_BY_LOCALE[locale][id][perspective];
}

/** 4 步聚光灯导览：双视角 × 中英文完整文案。 */
const TOUR_STEPS: Record<Locale, Record<PerspectiveId, TourStepCopy[]>> = {
  zh: {
    finance: [
      {
        target: 'chart',
        badge: '第 1 / 4 步 · 看主图',
        title: '左图：看「市场价」有没有甩开「真实净值」',
        bullets: [
          {
            colorClass: 'bg-foreground',
            text: '黑色实线 = 场内此刻真金白银的成交价',
          },
          {
            colorClass: 'bg-accent-blue',
            text: '蓝色虚线 = 资产真实的“锚”（外部净值 NAV）',
          },
          {
            colorClass: 'bg-accent-red',
            text: '冒出大块红色阴影 = 买贵了！价格已经脱锚产生高溢价',
          },
        ],
        takeaway:
          '浅蓝色带宽是「无套利走廊」：黑线一旦冲出走廊，套利者就会出手把它按回来——前提是套利阀门没锁死。',
      },
      {
        target: 'orderbook',
        badge: '第 2 / 4 步 · 看盘口',
        title: '右图：看买卖挂单和「闪崩」前兆',
        bullets: [
          {
            colorClass: 'bg-accent-red',
            text: '上半区红条 = 卖盘挂单（有人想卖），深红是做市商挂的',
          },
          {
            colorClass: 'bg-accent-green',
            text: '下半区绿条 = 买盘挂单（有人想买），深绿是做市商挂的',
          },
          {
            colorClass: 'bg-main',
            text: '中间黄条是买卖价差；一旦变红闪烁「撤单」，说明做市商/倒爷吓跑了，盘口会被瞬间砸穿！',
          },
        ],
        takeaway:
          '盘口柱子越厚，价格越稳；柱子一空，几笔小单就能砸出闪崩针尖。',
      },
      {
        target: 'kpi',
        badge: '第 3 / 4 步 · 看 4 个红绿灯',
        title: '顶上 4 张读数卡：只盯会不会「变红」',
        bullets: [
          {
            colorClass: 'bg-accent-red',
            text: '实时溢价率：超过 ±1.5% 亮红灯，说明市场价格已经失控偏离真实价值',
          },
          {
            colorClass: 'bg-main',
            text: '做市商库存：进度条冲向两端红线(±32)就会触发风控撤单',
          },
          {
            colorClass: 'bg-accent-green',
            text: 'AP 套利额度（QDII 外汇额度）：有额度时机构可按净值原价进货压回高价；归零变红 = 暂停申购断供，再高溢价也没人压得住',
          },
        ],
        takeaway:
          '任意一张卡片右上角都有「?」图标，随时悬停或点击即可看人话解释。',
      },
      {
        target: 'controls',
        badge: '第 4 / 4 步 · 亲手做个 15 秒实验',
        title: '下面 3 个滑块就是整个市场的「开关」',
        bullets: [
          {
            colorClass: 'bg-accent-green',
            text: '滑块 1 — AP 套利额度（QDII 外汇额度）：拉到 0，立刻亲眼看 ETF 溢价火箭起飞',
          },
          {
            colorClass: 'bg-accent-violet',
            text: '滑块 2（交易税/摩擦）：调高看浅蓝走廊变宽、成交变少',
          },
          {
            colorClass: 'bg-accent-red',
            text: '滑块 3（知情占比）：调高再点一次「向下冲击」，看做市商被收割到撤单闪崩',
          },
        ],
        takeaway:
          '速度太快可切 0.5x 慢动作或用「单步 +1」逐帧细看！建议现在直接点下方按钮体验第一个实验。',
      },
    ],
    game: [
      {
        target: 'chart',
        badge: '第 1 / 4 步 · 看主图',
        title: '左图：看「拍卖行价」有没有甩开「官方原价」',
        bullets: [
          {
            colorClass: 'bg-foreground',
            text: '黑色实线 = 拍卖行此刻玩家的真实成交价',
          },
          {
            colorClass: 'bg-accent-blue',
            text: '蓝色虚线 = 道具真实的“锚”（官方商城原价 / 真实估值）',
          },
          {
            colorClass: 'bg-accent-red',
            text: '冒出大块红色阴影 = 买贵了！价格已经脱锚产生高溢价',
          },
        ],
        takeaway:
          '浅蓝色带宽是「无套利走廊」：黑线一旦冲出走廊，套利者就会出手把它按回来——前提是套利阀门没锁死。',
      },
      {
        target: 'orderbook',
        badge: '第 2 / 4 步 · 看盘口',
        title: '右图：看拍卖行挂单和「砸盘闪崩」前兆',
        bullets: [
          {
            colorClass: 'bg-accent-red',
            text: '上半区红条 = 出售单，深红是拍卖行倒爷挂的货',
          },
          {
            colorClass: 'bg-accent-green',
            text: '下半区绿条 = 求购单，深绿是倒爷挂的托底收购盘',
          },
          {
            colorClass: 'bg-main',
            text: '中间黄条是买卖价差；一旦变红闪烁「撤单」，说明做市商/倒爷吓跑了，盘口会被瞬间砸穿！',
          },
        ],
        takeaway:
          '盘口柱子越厚，价格越稳；柱子一空，几笔小单就能砸出闪崩针尖。',
      },
      {
        target: 'kpi',
        badge: '第 3 / 4 步 · 看 4 个红绿灯',
        title: '顶上 4 张读数卡：只盯会不会「变红」',
        bullets: [
          {
            colorClass: 'bg-accent-red',
            text: '实时溢价率：超过 ±1.5% 亮红灯，说明市场价格已经失控偏离真实价值',
          },
          {
            colorClass: 'bg-main',
            text: '倒爷压货量：冲向两端红线(±32)倒爷怕版本削弱砸手里，会直接撤单跑路',
          },
          {
            colorClass: 'bg-accent-green',
            text: '商城限购补货量：归零变红 = 官方限购卖光，拍卖行黄牛价再高也没人能压住',
          },
        ],
        takeaway:
          '任意一张卡片右上角都有「?」图标，随时悬停或点击即可看人话解释。',
      },
      {
        target: 'controls',
        badge: '第 4 / 4 步 · 亲手做个 15 秒实验',
        title: '下面 3 个滑块就是整个市场的「开关」',
        bullets: [
          {
            colorClass: 'bg-accent-green',
            text: '滑块 1（限购补货额度）：拉到 0，立刻亲眼看拍卖行物价彻底起飞',
          },
          {
            colorClass: 'bg-accent-violet',
            text: '滑块 2（交易税/摩擦）：调高看浅蓝走廊变宽、成交变少',
          },
          {
            colorClass: 'bg-accent-red',
            text: '滑块 3（知情占比）：调高再点一次「向下冲击」，看做市商被收割到撤单闪崩',
          },
        ],
        takeaway:
          '速度太快可切 0.5x 慢动作或用「单步 +1」逐帧细看！建议现在直接点下方按钮体验第一个实验。',
      },
    ],
  },
  en: {
    finance: [
      {
        target: 'chart',
        badge: 'Step 1 / 4 · Read the main chart',
        title: 'Left chart: has the market price broken away from true NAV?',
        bullets: [
          {
            colorClass: 'bg-foreground',
            text: 'Solid black line = the real traded price on the exchange right now',
          },
          {
            colorClass: 'bg-accent-blue',
            text: "Blue dashed line = the asset's true anchor (its external NAV)",
          },
          {
            colorClass: 'bg-accent-red',
            text: 'A big red shading = you are overpaying; the price has detached from its anchor into a large premium',
          },
        ],
        takeaway:
          'The pale blue band is the no-arbitrage corridor: once the black line breaks out, arbitrageurs step in and push it back — as long as the arbitrage valve is not locked shut.',
      },
      {
        target: 'orderbook',
        badge: 'Step 2 / 4 · Read the order book',
        title: 'Right chart: watch the quotes and the warning signs of a flash crash',
        bullets: [
          {
            colorClass: 'bg-accent-red',
            text: 'Red bars in the upper half = sell quotes (people want to sell); dark red ones are posted by the market maker',
          },
          {
            colorClass: 'bg-accent-green',
            text: 'Green bars in the lower half = buy quotes (people want to buy); dark green ones are posted by the market maker',
          },
          {
            colorClass: 'bg-main',
            text: 'The yellow bar in the middle is the spread; if it turns red and flashes "quotes pulled", the market maker has fled and the book is about to be swept through!',
          },
        ],
        takeaway:
          'The thicker the book bars, the steadier the price; once they empty out, a few small orders can punch out a flash-crash wick.',
      },
      {
        target: 'kpi',
        badge: 'Step 3 / 4 · Read the four traffic lights',
        title: 'The four readout cards up top: just watch for red',
        bullets: [
          {
            colorClass: 'bg-accent-red',
            text: 'Live premium: above ±1.5% it lights up red, meaning the market price has detached from true value',
          },
          {
            colorClass: 'bg-main',
            text: 'MM inventory: as the bar pushes toward the red lines (±32), risk controls pull the quotes',
          },
          {
            colorClass: 'bg-accent-green',
            text: 'AP arbitrage quota (QDII FX quota): with quota, institutions can restock at NAV and cap the premium; at zero it turns red = subscriptions cut off, and no premium can be held down',
          },
        ],
        takeaway:
          'Every card has a "?" icon in its top-right corner — hover or click any time for a plain-language explanation.',
      },
      {
        target: 'controls',
        badge: 'Step 4 / 4 · Run a 15-second experiment yourself',
        title: 'The three sliders below are the switches for the whole market',
        bullets: [
          {
            colorClass: 'bg-accent-green',
            text: 'Slider 1 — AP arbitrage quota (QDII FX quota): drag it to 0 and watch the ETF premium take off like a rocket',
          },
          {
            colorClass: 'bg-accent-violet',
            text: 'Slider 2 (trading tax / friction): raise it to see the pale blue corridor widen and fills dry up',
          },
          {
            colorClass: 'bg-accent-red',
            text: 'Slider 3 (informed share): raise it and hit "Down Shock" again to watch the market maker get picked off until it pulls quotes in a flash crash',
          },
        ],
        takeaway:
          'Too fast? Switch to 0.5x slow motion or use "Step +1" to inspect frame by frame. Try the first experiment with the button below right now.',
      },
    ],
    game: [
      {
        target: 'chart',
        badge: 'Step 1 / 4 · Read the main chart',
        title: 'Left chart: has the auction price broken away from the official price?',
        bullets: [
          {
            colorClass: 'bg-foreground',
            text: 'Solid black line = what players actually pay in the auction house right now',
          },
          {
            colorClass: 'bg-accent-blue',
            text: "Blue dashed line = the item's true anchor (official shop price / fair value)",
          },
          {
            colorClass: 'bg-accent-red',
            text: 'A big red shading = you are overpaying; the price has detached from its anchor into a large premium',
          },
        ],
        takeaway:
          'The pale blue band is the no-arbitrage corridor: once the black line breaks out, arbitrage flippers step in and push it back — as long as the shop restock valve is not locked shut.',
      },
      {
        target: 'orderbook',
        badge: 'Step 2 / 4 · Read the order book',
        title: 'Right chart: watch the auction listings and the run-up to a dump',
        bullets: [
          {
            colorClass: 'bg-accent-red',
            text: 'Red bars in the upper half = sell listings; dark red ones are stock posted by flippers',
          },
          {
            colorClass: 'bg-accent-green',
            text: 'Green bars in the lower half = buy orders; dark green ones are flipper backstop bids',
          },
          {
            colorClass: 'bg-main',
            text: 'The yellow bar in the middle is the spread; if it turns red and flashes "quotes pulled", the flippers have bolted and the book is about to be smashed through!',
          },
        ],
        takeaway:
          'The thicker the book bars, the steadier the price; once they empty out, a few small orders can punch out a flash-crash wick.',
      },
      {
        target: 'kpi',
        badge: 'Step 3 / 4 · Read the four traffic lights',
        title: 'The four readout cards up top: just watch for red',
        bullets: [
          {
            colorClass: 'bg-accent-red',
            text: 'Live premium: above ±1.5% it lights up red, meaning the market price has detached from true value',
          },
          {
            colorClass: 'bg-main',
            text: 'Flipper stockpile: near the red lines (±32) flippers fear a nerf will strand their goods and pull their listings instead',
          },
          {
            colorClass: 'bg-accent-green',
            text: 'Daily shop restock quota: at zero it turns red = the official purchase limit is sold out, and no scalper price can be capped',
          },
        ],
        takeaway:
          'Every card has a "?" icon in its top-right corner — hover or click any time for a plain-language explanation.',
      },
      {
        target: 'controls',
        badge: 'Step 4 / 4 · Run a 15-second experiment yourself',
        title: 'The three sliders below are the switches for the whole market',
        bullets: [
          {
            colorClass: 'bg-accent-green',
            text: 'Slider 1 (restock quota): drag it to 0 and watch auction house prices take off',
          },
          {
            colorClass: 'bg-accent-violet',
            text: 'Slider 2 (trading tax / friction): raise it to see the pale blue corridor widen and fills dry up',
          },
          {
            colorClass: 'bg-accent-red',
            text: 'Slider 3 (informed share): raise it and hit "Down Shock" again to watch flippers get picked off until they pull listings in a flash crash',
          },
        ],
        takeaway:
          'Too fast? Switch to 0.5x slow motion or use "Step +1" to inspect frame by frame. Try the first experiment with the button below right now.',
      },
    ],
  },
};

export function getTourSteps(
  perspective: PerspectiveId,
  locale: Locale = 'zh',
): TourStepCopy[] {
  return TOUR_STEPS[locale][perspective];
}
