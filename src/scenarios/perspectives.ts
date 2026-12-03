import type { PerspectiveCopy, PerspectiveId } from '../types/scenario';
import { PRICE_SCALE, type MarketEvent } from '../types/simulation';

/**
 * 双世界观词典：同一套微观结构机制，两套完全不同的行业隐喻。
 * finance = 标普/纳指 QDII ETF 场内盘口与 AP 申赎套利
 * game     = 经典网游拍卖行（如魔兽 / 冒险岛 / DNF 热门强化石）与官方限购补货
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
      arbValve: 'AP 套利额度（QDII 外汇额度）',
      feeSink: '交易税累计 Sink',
    },
    sliders: {
      arbValve: {
        label: 'AP 套利额度（QDII 外汇额度）',
        hint: '有额度时机构可按净值原价申购压回高价；归零即暂停申购，溢价失控',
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
        'AP 套利额度（QDII 外汇额度）耗尽！暂停申购，ETF 退化为封闭式基金',
      ARB_RESUMED:
        'AP 套利额度（QDII 外汇额度）恢复！套利机构重新进场平抑溢价',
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
      ARB_RESUMED: '套利重启!',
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
        '即 AP 套利额度（QDII 外汇额度），指基金公司换汇买海外资产的剩余配额。有额度时机构可按净值原价申购并卖到场内压回高价；归零变红即暂停申购，ETF 退化为封闭盘，场内溢价持续失控。',
    },
  },
  game: {
    id: 'game',
    switchLabel: '网游拍卖行',
    appTitle: '网游拍卖行微观结构沙盒',
    appSubtitle: '为什么官方商城限购一卖光，拍卖行「强化石」价格就会彻底失控？',
    priceSeriesLabel: '拍卖行成交价',
    navSeriesLabel: '官方商城指导价',
    corridorLabel: '倒爷无利搬砖区',
    ghostLabel: '同种子残影对照',
    orderBookTitle: '拍卖行实时挂单',
    bidLabel: '求购单',
    askLabel: '出售单',
    mmLegend: '拍卖行倒爷挂单',
    otherLegend: '普通玩家挂单',
    kpi: {
      premium: '黄牛溢价率',
      spread: '买卖价差',
      inventory: '倒爷压货量',
      arbValve: '商城限购补货量',
      feeSink: '拍卖行税回收金币',
    },
    sliders: {
      arbValve: {
        label: '官方限购补货额度',
        hint: '只要商城还能原价买来倒卖，拍卖行就涨不上去；一旦售罄，黄牛价立刻起飞',
        infiniteText: '∞ 商城无限卖',
        lockedText: '限购已售罄',
      },
      feeRate: {
        label: '拍卖行手续费（税）',
        hint: '手续费越高，倒爷来回倒手成本越大，价格容忍区间越宽，也能回收更多金币',
      },
      informedRatio: {
        label: '测试服泄密党占比',
        hint: '提前知道下周版本加强/削弱的玩家越多，倒爷被割得越狠，差价拉得越宽',
      },
    },
    actions: {
      shockUp: '测试服大加强 +3.5%',
      shockDown: '测试服大削弱 -3.5%',
    },
    events: {
      ARB_QUOTA_DEPLETED:
        '官方每日限购已售罄！没人能原价进货平抑，拍卖行价格彻底失控',
      ARB_RESUMED:
        '官方商城限购补货恢复！倒爷重新原价进货砸盘压回高价',
      ARB_EXECUTED:
        '倒爷从官方商城进货砸盘，拍卖行高价被压回指导价附近',
      MM_WITHDRAW:
        '拍卖行倒爷压货爆仓，恐慌撤单跑路，挂单瞬间被抽空',
      MM_RECOVER:
        '拍卖行倒爷重新上架，买卖挂单恢复正常',
      VALUE_SHOCK:
        '测试服补丁消息流出，强化石真实价值瞬间重估',
      LIQUIDITY_EXHAUSTED:
        '拍卖行求购单被砸穿，暂时无人接盘',
    },
    eventBadges: {
      ARB_QUOTA_DEPLETED: '限购售罄!',
      ARB_RESUMED: '补货恢复!',
      MM_WITHDRAW: '倒爷撤单!',
      VALUE_SHOCK: '版本泄密!',
    },
    chartHints: {
      price: '黑线=拍卖行价 · 蓝虚线=官方原价 · 冒红=黄牛溢价买贵了',
      orderBook: '上红出售 / 下绿求购 · 深色是倒爷撑起的挂单',
    },
    kpiHelp: {
      premium:
        '拍卖行价格比官方原价/真实价值贵了多少。超过 ±1.5% 变红，说明黄牛已经把价格炒脱锚了。',
      spread:
        '最低一口价出售与最高求购价的差额。下方是拍卖行手续费从全服永久回收的金币总量。',
      inventory:
        '拍卖行倒爷手里压着的净存货。冲向红线(±32)时倒爷怕版本削弱砸手里，会直接撤单跑路引发闪崩。',
      arbValve:
        '官方商城/NPC 今日剩余可原价购买的补货额度。归零变红=限购售罄，拍卖行价格再高也没人能平抑。',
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
