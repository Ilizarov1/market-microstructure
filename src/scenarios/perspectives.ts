import type { PerspectiveCopy, PerspectiveId } from '../types/scenario';
import { PRICE_SCALE, type MarketEvent } from '../types/simulation';

/**
 * 双世界观词典：同一套微观结构机制，两套完全不同的行业隐喻。
 * finance = 标普/纳指 QDII ETF 场内盘口与 AP 申赎套利
 * game     = EVE 吉他 4-4 交易行与跨区搬砖商
 */
export const PERSPECTIVES: Record<PerspectiveId, PerspectiveCopy> = {
  finance: {
    id: 'finance',
    switchLabel: '金融 ETF',
    appTitle: 'QDII ETF 场内微观结构沙盒',
    appSubtitle: '为什么外汇额度一卡死，ETF 就会脱锚炸溢价？',
    priceSeriesLabel: '场内成交价',
    navSeriesLabel: '外部真实净值 NAV',
    corridorLabel: '无套利申赎走廊',
    ghostLabel: '同种子残影对照',
    orderBookTitle: 'ETF 场内限价盘口',
    bidLabel: '买盘',
    askLabel: '卖盘',
    mmLegend: '做市商挂单',
    otherLegend: '散户 / 套利盘挂单',
    kpi: {
      premium: '实时溢价率',
      spread: '买卖价差',
      inventory: '做市商库存',
      arbValve: 'AP 套利额度',
      feeSink: '交易税累计 Sink',
    },
    sliders: {
      arbValve: {
        label: 'AP 外汇套利额度',
        hint: '额度见底时申赎套利停摆，溢价再高也没人平抑',
        infiniteText: '∞ 无限额度',
        lockedText: '额度锁死',
      },
      feeRate: {
        label: '交易摩擦 / 手续费',
        hint: '摩擦越大，无套利走廊越宽，成交越稀疏',
      },
      informedRatio: {
        label: '知情交易者占比',
        hint: '知情盘越多，做市商被收割得越狠，价差越宽',
      },
    },
    actions: {
      shockUp: '外盘跳涨 +3.5%',
      shockDown: '外盘跳空 -3.5%',
    },
    events: {
      ARB_QUOTA_DEPLETED:
        'QDII 外汇额度耗尽！AP 停机，ETF 退化为封闭式基金',
      ARB_EXECUTED:
        'AP 申赎套利成交，场内价格被拉回净值走廊',
      MM_WITHDRAW:
        '做市商库存告急，撤单离场，盘口流动性骤降',
      MM_RECOVER:
        '做市商重返盘口，双边报价恢复',
      VALUE_SHOCK:
        '外盘净值跳变，真实价值瞬间重定价',
      LIQUIDITY_EXHAUSTED:
        '盘口买盘被吃穿，流动性彻底枯竭',
    },
    eventBadges: {
      ARB_QUOTA_DEPLETED: '额度耗尽!',
      MM_WITHDRAW: '做市商撤单!',
      VALUE_SHOCK: '外盘跳变!',
    },
    chartHints: {
      price: '黑线=市场价 · 蓝虚线=真实净值 · 冒红=溢价买贵了',
      orderBook: '上红卖单 / 下绿买单 · 深色是做市商撑盘',
    },
    kpiHelp: {
      premium:
        '场内成交价高出外部真实净值(NAV)的百分比。正常应贴近 0%；一旦超过 ±1.5% 变红，说明套利压不住价格了。',
      spread:
        '卖一与买一之间的缝隙（即刻买卖的交易成本）。下方累计 Sink 是被手续费永久回收的资金总额。',
      inventory:
        '做市商手头囤积的多空净仓位。冲向两端红线(±32)时会触发风控撤单，导致盘口瞬间抽空闪崩。',
      arbValve:
        'AP 申赎套利的剩余额度。额度归零变红后，ETF 退化为封闭式基金，场内溢价会持续失控。',
    },
  },
  game: {
    id: 'game',
    switchLabel: '游戏交易行',
    appTitle: 'EVE 吉他 4-4 交易行微观结构沙盒',
    appSubtitle: '为什么星门航道一封锁，前线交易行就会脱锚炸价？',
    priceSeriesLabel: '交易行成交价',
    navSeriesLabel: '版本补丁真实估值',
    corridorLabel: '跨区搬砖利润走廊',
    ghostLabel: '同种子残影对照',
    orderBookTitle: '吉他 4-4 全玩家挂单簿',
    bidLabel: '收购单',
    askLabel: '出售单',
    mmLegend: '囤货大商挂单',
    otherLegend: '散人 / 搬砖商挂单',
    kpi: {
      premium: '实时溢价率',
      spread: '收售差价',
      inventory: '大商囤货库存',
      arbValve: '星门航道运力',
      feeSink: '交易行税累计 Sink',
    },
    sliders: {
      arbValve: {
        label: '星门航道运力额度',
        hint: '运力耗尽时搬砖商断供，溢价再高也没人跨区平抑',
        infiniteText: '∞ 航道畅通',
        lockedText: '航道封锁',
      },
      feeRate: {
        label: '交易行税 / 摩擦',
        hint: '税越高搬砖走廊越宽；暗黑 3 零摩擦拍卖行通缩，流放之路高摩擦稳住经济',
      },
      informedRatio: {
        label: '内幕消息党占比',
        hint: '内幕党越多，囤货大商被割得越狠，收售差价越宽',
      },
    },
    actions: {
      shockUp: '补丁史诗加强 +3.5%',
      shockDown: '补丁大削弱 -3.5%',
    },
    events: {
      ARB_QUOTA_DEPLETED:
        '星门航道运力耗尽！搬砖商断供，前线交易行彻底脱锚',
      ARB_EXECUTED:
        '跨区搬砖成交，前线价格被拉回估值走廊',
      MM_WITHDRAW:
        '囤货大商库存爆仓，撤单离场，盘口瞬间抽空',
      MM_RECOVER:
        '囤货大商重返交易行，收售双边报价恢复',
      VALUE_SHOCK:
        '版本补丁估值跳变，装备真实价值瞬间重定价',
      LIQUIDITY_EXHAUSTED:
        '交易行收购单被吃穿，流动性彻底枯竭',
    },
    eventBadges: {
      ARB_QUOTA_DEPLETED: '航道断供!',
      MM_WITHDRAW: '大商撤单!',
      VALUE_SHOCK: '补丁跳变!',
    },
    chartHints: {
      price: '黑线=交易行价 · 蓝虚线=补丁真实值 · 冒红=溢价虚高',
      orderBook: '上红出售 / 下绿收购 · 深色是囤货大商挂单',
    },
    kpiHelp: {
      premium:
        '前线交易行价格高出真实补丁估值的百分比。超过 ±1.5% 变红，说明搬砖商已经拉不住虚高价格了。',
      spread:
        '最低出售价与最高收购价的差价。下方累计 Sink 是交易行税从游戏世界永久回收的金币总量。',
      inventory:
        '囤货大商手里的净压货量。冲向红线(±32)时大商怕版本崩盘会直接撤单跑路，引发盘口闪崩。',
      arbValve:
        '跨星域运货的剩余航道运力。运力归零变红即航道封锁，前线交易行价格彻底脱锚。',
    },
  },
};

const PRICE_LABEL: Record<PerspectiveId, string> = {
  finance: '场内价',
  game: '成交价',
};

const NAV_LABEL: Record<PerspectiveId, string> = {
  finance: '净值',
  game: '估值',
};

/**
 * 把一条微观事件格式化为带 tick、价格与视角播报的单行文案。
 * 例：`[T#128] 场内价 103.2 · 净值 100.0 | QDII 外汇额度耗尽！...`
 */
export function formatMarketEvent(
  event: MarketEvent,
  perspective: PerspectiveId,
): string {
  const copy = PERSPECTIVES[perspective];
  const price = (event.priceTick / PRICE_SCALE).toFixed(1);
  const nav = (event.navTick / PRICE_SCALE).toFixed(1);
  const shock =
    event.deltaTicks === undefined
      ? ''
      : ` / 跳变 ${event.deltaTicks > 0 ? '+' : ''}${(
          event.deltaTicks / PRICE_SCALE
        ).toFixed(1)}`;

  return `[T#${event.tick}] ${PRICE_LABEL[perspective]} ${price} · ${NAV_LABEL[perspective]} ${nav}${shock} | ${copy.events[event.kind]}`;
}
