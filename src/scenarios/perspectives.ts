import type {
  Locale,
  PerspectiveCopy,
  PerspectiveId,
} from '../types/scenario';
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
    premiumLegend: '溢价区',
    discountLegend: '折价区',
    orderBookColumns: {
      price: '价格',
      depth: '上卖单 · 下买单',
      qty: '挂单量',
    },
    spreadTooltip: {
      title: 'Spread（买卖价差）是什么？',
      body: '等于「最低卖一价 − 最高买一价」，代表此刻立刻买进再卖出要付出的瞬时流动性成本。市场平稳时很窄；知情盘激增或做市商撤单时会骤然拉宽并变红告警。',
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
    premiumLegend: '溢价区',
    discountLegend: '折价区',
    orderBookColumns: {
      price: '价格',
      depth: '上出售单 · 下求购单',
      qty: '挂单量',
    },
    spreadTooltip: {
      title: 'Spread（买卖价差）是什么？',
      body: '等于「最低出售价 − 最高求购价」，代表此刻秒买再秒卖会立刻亏掉的差价。盘口厚时很窄；倒爷被泄密党割到撤单时会瞬间拉宽并变红告警。',
    },
  },
};

/**
 * 英文世界观词典：与中文词典逐字段一一对应，术语采用金融行业通用写法
 * （QDII ETF / AP FX Quota）与欧美 MMO 玩家口语（auction house / flippers）。
 */
export const PERSPECTIVES_EN: Record<PerspectiveId, PerspectiveCopy> = {
  finance: {
    id: 'finance',
    switchLabel: 'Finance ETF',
    appTitle: 'QDII ETF On-Exchange Microstructure Sandbox',
    appSubtitle:
      'Why does an ETF blow out to a huge premium the moment its FX quota dries up?',
    priceSeriesLabel: 'On-Exchange Price',
    navSeriesLabel: 'True Net Asset Value (NAV)',
    corridorLabel: 'No-Arbitrage Creation/Redemption Corridor',
    ghostLabel: 'Same-Seed Ghost Overlay',
    orderBookTitle: 'ETF On-Exchange Limit Order Book',
    bidLabel: 'Bids',
    askLabel: 'Asks',
    mmLegend: 'Market Maker Quotes',
    otherLegend: 'Retail / Arbitrageur Quotes',
    kpi: {
      premium: 'Live Premium',
      spread: 'Bid-Ask Spread',
      inventory: 'MM Inventory',
      arbValve: 'AP Arbitrage Quota (QDII FX Quota)',
      feeSink: 'Cumulative Fee Sink',
    },
    sliders: {
      arbValve: {
        label: 'AP Arbitrage Quota (QDII FX Quota)',
        hint: 'While quota is available, institutions can subscribe at NAV and sell on-exchange to cap the premium; at zero, subscriptions are suspended and the premium runs away.',
        infiniteText: '∞ Unlimited Quota',
        lockedText: 'Quota Locked',
      },
      feeRate: {
        label: 'Trading Friction / Fee',
        hint: 'Higher friction widens the no-arbitrage corridor and thins out fills.',
      },
      informedRatio: {
        label: 'Informed Trader Share',
        hint: 'More informed flow means market makers get picked off harder and the spread widens further.',
      },
    },
    actions: {
      shockUp: 'Overseas Market Gap Up +3.5%',
      shockDown: 'Overseas Market Gap Down -3.5%',
    },
    events: {
      ARB_QUOTA_DEPLETED:
        'AP arbitrage quota (QDII FX quota) exhausted! Subscriptions are suspended and the ETF degrades into a closed-end fund.',
      ARB_RESUMED:
        'AP arbitrage quota (QDII FX quota) restored! Arbitrage desks are back to compress the premium.',
      ARB_EXECUTED:
        'AP creation/redemption arbitrage filled; the on-exchange price is pulled back into the NAV corridor.',
      MM_WITHDRAW:
        'Market maker inventory critically low, quotes pulled and book liquidity collapses.',
      MM_RECOVER:
        'Market maker returns to the book with two-sided quotes.',
      VALUE_SHOCK:
        'Overseas NAV jumps; fair value is instantly repriced.',
      LIQUIDITY_EXHAUSTED:
        'Bids are swept through the book; liquidity is completely drained.',
    },
    eventBadges: {
      ARB_QUOTA_DEPLETED: 'Quota Out!',
      ARB_RESUMED: 'Arb Back!',
      MM_WITHDRAW: 'MM Pull!',
      VALUE_SHOCK: 'NAV Shock!',
    },
    chartHints: {
      price:
        'Black line = market price · Blue dashed = true NAV · Red zone = paying up',
      orderBook:
        'Red asks on top / Green bids below · Dark bars are market-maker quotes',
    },
    kpiHelp: {
      premium:
        'How far the on-exchange price sits above true NAV. It should hug 0%; above ±1.5% it turns red, meaning arbitrage can no longer hold the price down.',
      spread:
        'The gap between best ask and best bid, i.e. the immediate round-trip cost. The cumulative Sink below is the total capital permanently removed by fees.',
      inventory:
        "The market maker's net long/short position. As it approaches the red lines (±32), risk controls pull quotes, briefly draining the book and causing a flash crash.",
      arbValve:
        "The AP arbitrage quota (QDII FX quota): the fund company's remaining allowance to convert currency and buy overseas assets. With quota, institutions can subscribe at NAV and sell on-exchange to cap the premium; at zero it turns red, subscriptions stop, the ETF becomes a closed book and the premium keeps spiralling.",
    },
    premiumLegend: 'Premium',
    discountLegend: 'Discount',
    orderBookColumns: {
      price: 'Price',
      depth: 'Asks ↑ · Bids ↓',
      qty: 'Size',
    },
    spreadTooltip: {
      title: 'What is the Spread?',
      body: 'It equals "best ask − best bid", the instantaneous liquidity cost of buying and immediately selling. It stays tight in calm markets and blows out (turning red) when informed flow surges or market makers pull their quotes.',
    },
  },
  game: {
    id: 'game',
    switchLabel: 'MMO Auction House',
    appTitle: 'MMO Auction House Microstructure Sandbox',
    appSubtitle:
      'Why does the auction-house price of an Enhancement Stone spiral out of control once the official shop daily restock sells out?',
    priceSeriesLabel: 'Auction House Price',
    navSeriesLabel: 'Official Shop Reference Price',
    corridorLabel: 'Flipper No-Profit Zone',
    ghostLabel: 'Same-Seed Ghost Overlay',
    orderBookTitle: 'Live Auction House Listings',
    bidLabel: 'Buy Orders',
    askLabel: 'Sell Listings',
    mmLegend: 'Flipper Listings',
    otherLegend: 'Regular Player Listings',
    kpi: {
      premium: 'Scalper Premium',
      spread: 'Bid-Ask Spread',
      inventory: 'Flipper Stockpile',
      arbValve: 'Daily Shop Restock Quota',
      feeSink: 'Auction House Tax Sink (Gold)',
    },
    sliders: {
      arbValve: {
        label: 'Official Daily Purchase / Restock Quota',
        hint: 'As long as the shop still sells at the reference price for flipping, the auction house cannot run; once it sells out, scalper prices take off immediately.',
        infiniteText: '∞ Unlimited Shop Stock',
        lockedText: 'Sold Out',
      },
      feeRate: {
        label: 'Auction House Fee (Tax)',
        hint: 'Higher fees make round-trip flipping costlier, widen the tolerated price band and recycle more gold.',
      },
      informedRatio: {
        label: 'Test-Server Leaker Share',
        hint: "The more players who know next patch's buffs or nerfs in advance, the harder flippers get picked off and the wider the spread.",
      },
    },
    actions: {
      shockUp: 'Test Server Buff +3.5%',
      shockDown: 'Test Server Nerf -3.5%',
    },
    events: {
      ARB_QUOTA_DEPLETED:
        'Official daily purchase quota sold out! Nobody can restock at the reference price to cap the market, so auction prices spiral completely out of control.',
      ARB_RESUMED:
        'Official shop restock quota restored! Flippers rush back to buy at the reference price and undercut the market.',
      ARB_EXECUTED:
        'Flippers restock from the official shop and dump; auction prices are pressed back near the reference price.',
      MM_WITHDRAW:
        'Flippers are over-leveraged on stock, panic-pull their listings and vanish; the book is swept empty in an instant.',
      MM_RECOVER:
        'Flippers relist; two-sided quotes are back to normal.',
      VALUE_SHOCK:
        'Test-server patch notes leak; the true value of Enhancement Stones is instantly repriced.',
      LIQUIDITY_EXHAUSTED:
        'Buy orders are smashed through; for now nobody is left to take the other side.',
    },
    eventBadges: {
      ARB_QUOTA_DEPLETED: 'Sold Out!',
      ARB_RESUMED: 'Restocked!',
      MM_WITHDRAW: 'Flippers Out!',
      VALUE_SHOCK: 'Patch Leak!',
    },
    chartHints: {
      price:
        'Black line = auction price · Blue dashed = official reference price · Red zone = scalper premium',
      orderBook:
        'Red sell listings on top / Green buy orders below · Dark bars are flipper listings',
    },
    kpiHelp: {
      premium:
        'How much more the auction house charges than the official reference price / true value. Above ±1.5% it turns red, meaning scalpers have already pushed the price off its anchor.',
      spread:
        'The gap between the cheapest buyout listing and the highest buy order. Below is the total gold permanently removed from the server by auction house fees.',
      inventory:
        'The net stock the auction-house flippers are sitting on. Near the red lines (±32) they fear a nerf will strand their inventory and pull their listings, triggering a flash crash.',
      arbValve:
        'Remaining daily quota to buy restock items at the reference price from the official shop/NPC. At zero it turns red: sold out, and nobody can cap the auction price no matter how high it goes.',
    },
    premiumLegend: 'Premium',
    discountLegend: 'Discount',
    orderBookColumns: {
      price: 'Price',
      depth: 'Sell Listings ↑ · Buy Orders ↓',
      qty: 'Size',
    },
    spreadTooltip: {
      title: 'What is the Spread?',
      body: 'It equals "lowest sell listing − highest buy order", the loss you would take buying and immediately reselling. It stays tight when the book is deep and blows out (turning red) when flippers get picked off by leakers and pull their listings.',
    },
  },
};

const PRICE_LABEL: Record<Locale, Record<PerspectiveId, string>> = {
  zh: {
    finance: '场内价',
    game: '成交价',
  },
  en: {
    finance: 'Price',
    game: 'AH Price',
  },
};

const NAV_LABEL: Record<Locale, Record<PerspectiveId, string>> = {
  zh: {
    finance: '净值',
    game: '估值',
  },
  en: {
    finance: 'NAV',
    game: 'Ref Value',
  },
};

const SHOCK_LABEL: Record<Locale, string> = {
  zh: '跳变',
  en: 'Shock',
};

/**
 * 把一条微观事件格式化为带 tick、价格与视角播报的单行文案。
 * 例：`[T#128] 场内价 103.2 · 净值 100.0 | QDII 外汇额度耗尽！...`
 * 英文例：`[T#128] Price 103.2 · NAV 100.0 / Shock -4.5 | AP quota exhausted...`
 */
export function formatMarketEvent(
  event: MarketEvent,
  perspective: PerspectiveId,
  locale: Locale = 'zh',
): string {
  const copy =
    locale === 'en' ? PERSPECTIVES_EN[perspective] : PERSPECTIVES[perspective];
  const price = (event.priceTick / PRICE_SCALE).toFixed(1);
  const nav = (event.navTick / PRICE_SCALE).toFixed(1);
  const shock =
    event.deltaTicks === undefined
      ? ''
      : ` / ${SHOCK_LABEL[locale]} ${event.deltaTicks > 0 ? '+' : ''}${(
          event.deltaTicks / PRICE_SCALE
        ).toFixed(1)}`;

  return `[T#${event.tick}] ${PRICE_LABEL[locale][perspective]} ${price} · ${NAV_LABEL[locale][perspective]} ${nav}${shock} | ${copy.events[event.kind]}`;
}
