// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CANVAS_THEME,
  OrderBookDepthRenderer,
  PriceNavChartRenderer,
  computePriceDomain,
  formatTickPrice,
} from '../index';
import type {
  BookLevel,
  BookSnapshot,
  GhostSeries,
  MarketEvent,
  OhlcPoint,
  PerspectiveCopy,
  RenderFrame,
  SimulationMetrics,
} from '../../types';

// Vite injects import.meta.glob at runtime; the project tsconfig omits vite/client types.
// @ts-expect-error import.meta.glob is provided by Vite/Vitest, not by lib.dom.
const renderSources = import.meta.glob('../*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

interface MockCanvasContext {
  ctx: CanvasRenderingContext2D;
  fills: string[];
  strokes: string[];
  spies: Record<string, ReturnType<typeof vi.fn>>;
}

const CONTEXT_METHODS = [
  'save',
  'restore',
  'beginPath',
  'closePath',
  'moveTo',
  'lineTo',
  'fill',
  'stroke',
  'fillRect',
  'strokeRect',
  'clearRect',
  'rect',
  'clip',
  'arc',
  'setLineDash',
  'setTransform',
  'translate',
  'scale',
  'rotate',
  'fillText',
  'strokeText',
  'measureText',
  'createLinearGradient',
] as const;

function createMockContext(): MockCanvasContext {
  const target: Record<string | symbol, unknown> = {
    canvas: null,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '10px sans-serif',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    lineJoin: 'miter',
    lineCap: 'butt',
    globalAlpha: 1,
  };
  const spies: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const name of CONTEXT_METHODS) {
    const spy = vi.fn(() => {
      if (name === 'measureText') return { width: 12 };
      if (name === 'createLinearGradient') return { addColorStop: vi.fn() };
      return undefined;
    });
    spies[name] = spy;
    target[name] = spy;
  }

  const fills: string[] = [];
  const strokes: string[] = [];
  const ctx = new Proxy(target, {
    set(obj, property, value) {
      if (property === 'fillStyle' && typeof value === 'string') fills.push(value);
      if (property === 'strokeStyle' && typeof value === 'string') strokes.push(value);
      obj[property] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

  return { ctx, fills, strokes, spies };
}

function makeMetrics(overrides: Partial<SimulationMetrics> = {}): SimulationMetrics {
  return {
    tick: 120,
    lastPriceTick: 1010,
    midTick: 1008,
    navTick: 1000,
    premiumPct: 1,
    spreadTicks: 4,
    mmInventory: 0,
    mmMaxInventory: 100,
    mmWithdrawn: false,
    mmToxicity: 0.08,
    arbQuotaRemaining: 60,
    arbQuotaMax: 100,
    arbInfinite: false,
    arbBandTicks: 20,
    cumulativeVolume: 5_000,
    cumulativeFeeSink: 12,
    tradeCount: 80,
    arbTradeCount: 4,
    ...overrides,
  };
}

function makeLevel(priceTick: number, mmQty: number, otherQty: number): BookLevel {
  return { priceTick, mmQty, otherQty, totalQty: mmQty + otherQty };
}

function makeBook(overrides: Partial<BookSnapshot> = {}): BookSnapshot {
  return {
    bids: Array.from({ length: 10 }, (_, index) =>
      makeLevel(1000 - index * 2, 90 - index * 4, 40 + index * 6),
    ),
    asks: Array.from({ length: 10 }, (_, index) =>
      makeLevel(1004 + index * 2, 80 - index * 4, 30 + index * 5),
    ),
    bestBidTick: 1000,
    bestAskTick: 1004,
    midTick: 1002,
    spreadTicks: 4,
    ...overrides,
  };
}

function makeSeries(count = 40): OhlcPoint[] {
  return Array.from({ length: count }, (_, index) => {
    const base = 1000 + Math.round(Math.sin(index / 4) * 14) + index;
    return {
      tickStart: index * 3,
      tickEnd: index * 3 + 2,
      openTick: base - 2,
      highTick: base + 6,
      lowTick: base - 8,
      closeTick: base,
      navTick: 1000,
      arbBandTicks: 20,
      volume: 100 + index,
    };
  });
}

function makeGhost(): GhostSeries {
  return {
    seed: 42,
    label: '残影 #42',
    points: [
      { tick: 0, closeTick: 990 },
      { tick: 40, closeTick: 1035 },
      { tick: 80, closeTick: 1014 },
      { tick: 117, closeTick: 1088 },
    ],
  };
}

function makeEvents(): MarketEvent[] {
  return [
    {
      id: 1,
      tick: 15,
      kind: 'ARB_QUOTA_DEPLETED',
      priceTick: 1006,
      navTick: 1000,
    },
    {
      id: 2,
      tick: 60,
      kind: 'MM_WITHDRAW',
      priceTick: 1012,
      navTick: 1001,
    },
    {
      id: 3,
      tick: 90,
      kind: 'VALUE_SHOCK',
      priceTick: 980,
      navTick: 960,
      deltaTicks: -40,
    },
    {
      id: 4,
      tick: 9999,
      kind: 'MM_RECOVER',
      priceTick: 1000,
      navTick: 1000,
    },
  ];
}

function makeFrame(overrides: Partial<RenderFrame> = {}): RenderFrame {
  return {
    metrics: makeMetrics(),
    book: makeBook(),
    series: makeSeries(),
    recentEvents: [],
    lastTradePulse: null,
    running: true,
    speedMultiplier: 1,
    ...overrides,
  };
}

const COPY: PerspectiveCopy = {
  id: 'finance',
  switchLabel: '金融 ETF',
  appTitle: '市场微观结构',
  appSubtitle: '测试副本',
  priceSeriesLabel: '成交价',
  navSeriesLabel: 'NAV 净值',
  corridorLabel: '无套利走廊',
  ghostLabel: '残影',
  orderBookTitle: '盘口深度',
  bidLabel: '买盘',
  askLabel: '卖盘',
  mmLegend: '做市商',
  otherLegend: '散户',
  kpi: {
    premium: '溢价率',
    spread: '价差',
    inventory: '库存',
    arbValve: '套利阀门',
    feeSink: '税费',
  },
  sliders: {
    arbValve: {
      label: '套利阀门',
      hint: '额度',
      infiniteText: '无限',
      lockedText: '锁死',
    },
    feeRate: { label: '交易摩擦', hint: '摩擦' },
    informedRatio: { label: '知情占比', hint: '知情' },
  },
  actions: { shockUp: '向上冲击', shockDown: '向下冲击' },
  events: {
    ARB_QUOTA_DEPLETED: '套利额度归零',
    ARB_RESUMED: '套利重启',
    ARB_EXECUTED: '套利成交',
    MM_WITHDRAW: '做市商已撤单 / 流动性抽空',
    MM_RECOVER: '做市商回归',
    VALUE_SHOCK: '外部价值跳变',
    LIQUIDITY_EXHAUSTED: '流动性抽空',
  },
};

let mock: MockCanvasContext;

function createCanvas(width = 800, height = 420): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

beforeEach(() => {
  mock = createMockContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mock.ctx);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('computePriceDomain', () => {
  it('returns a legal min span for an empty series', () => {
    const domain = computePriceDomain([], null);
    expect(Number.isFinite(domain.minTick)).toBe(true);
    expect(Number.isFinite(domain.maxTick)).toBe(true);
    expect(domain.minTick).toBeLessThan(domain.maxTick);
    expect(domain.maxTick - domain.minTick).toBeGreaterThanOrEqual(24);
  });

  it('envelopes an extreme crash low without shrinking the window', () => {
    const series = makeSeries(12);
    series[7] = {
      ...series[7],
      lowTick: 820,
      highTick: 1310,
      closeTick: 828,
    };
    const domain = computePriceDomain(series, null);
    expect(domain.minTick).toBeLessThanOrEqual(820);
    expect(domain.maxTick).toBeGreaterThanOrEqual(1310);
    expect(domain.maxTick - domain.minTick).toBeGreaterThanOrEqual(24);
  });

  it('envelopes the NAV ± arbBand corridor as part of the domain', () => {
    const series = makeSeries(6).map((point) => ({
      ...point,
      navTick: 1000,
      arbBandTicks: 60,
      highTick: 1010,
      lowTick: 990,
    }));
    const domain = computePriceDomain(series, null);
    expect(domain.minTick).toBeLessThanOrEqual(940);
    expect(domain.maxTick).toBeGreaterThanOrEqual(1060);
  });

  it('extends the domain to cover a ghost series', () => {
    const ghost: GhostSeries = {
      seed: 7,
      label: 'ghost',
      points: [
        { tick: 0, closeTick: 700 },
        { tick: 50, closeTick: 1320 },
      ],
    };
    const domain = computePriceDomain([], ghost);
    expect(domain.minTick).toBeLessThanOrEqual(700);
    expect(domain.maxTick).toBeGreaterThanOrEqual(1320);
    expect(domain.maxTick - domain.minTick).toBeGreaterThanOrEqual(24);
  });
});

describe('formatTickPrice', () => {
  it('formats ticks as one-decimal price units', () => {
    expect(formatTickPrice(1000)).toBe('100.0');
    expect(formatTickPrice(1005)).toBe('100.5');
    expect(formatTickPrice(0)).toBe('0.0');
    expect(formatTickPrice(-3)).toBe('-0.3');
  });
});

describe('PriceNavChartRenderer', () => {
  it('resizes with dpr and paints every layer', () => {
    const canvas = createCanvas(800, 420);
    const renderer = new PriceNavChartRenderer(canvas);

    renderer.resize(800, 420, 2);
    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(840);
    expect(mock.spies.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);

    const frame = makeFrame({
      recentEvents: makeEvents(),
      lastTradePulse: { side: 'SELL', priceTick: 1004, qty: 12, tick: 120 },
    });
    expect(() =>
      renderer.render({ frame, ghost: makeGhost(), copy: COPY }),
    ).not.toThrow();

    expect(mock.spies.beginPath).toHaveBeenCalled();
    expect(mock.spies.moveTo).toHaveBeenCalled();
    expect(mock.spies.lineTo).toHaveBeenCalled();
    expect(mock.spies.stroke).toHaveBeenCalled();
    expect(mock.spies.fill).toHaveBeenCalled();
    expect(mock.spies.fillRect).toHaveBeenCalled();
    expect(mock.spies.fillText).toHaveBeenCalled();

    expect(mock.fills).toContain(CANVAS_THEME.corridorFill);
    expect(
      mock.fills.includes(CANVAS_THEME.premiumFill) ||
        mock.fills.includes(CANVAS_THEME.discountFill),
    ).toBe(true);
    expect(mock.fills).toContain(CANVAS_THEME.highlightYellow);
    expect(mock.strokes).toContain(CANVAS_THEME.corridorStroke);
    expect(mock.strokes).toContain(CANVAS_THEME.ghostLine);
    expect(mock.strokes).toContain(CANVAS_THEME.navLine);
    expect(mock.strokes).toContain(CANVAS_THEME.priceLine);
    expect(mock.strokes).toContain(CANVAS_THEME.border);
  });

  it('renders an empty frame plus an empty ghost safely', () => {
    const renderer = new PriceNavChartRenderer(createCanvas(320, 180));
    renderer.resize(320, 180, 1);
    expect(() =>
      renderer.render({
        frame: makeFrame({ series: [], recentEvents: [], lastTradePulse: null }),
        ghost: { seed: 1, label: '', points: [] },
        copy: COPY,
      }),
    ).not.toThrow();
    expect(mock.spies.fillText).toHaveBeenCalledWith(
      expect.stringMatching(/^-?\d+\.\d$/),
      expect.any(Number),
      expect.any(Number),
    );
    expect(mock.fills).toContain(CANVAS_THEME.bg);
  });

  it('stops painting after dispose', () => {
    const renderer = new PriceNavChartRenderer(createCanvas(400, 240));
    renderer.resize(400, 240, 1);
    renderer.render({ frame: makeFrame(), ghost: null, copy: COPY });
    renderer.dispose();
    const callsBefore = mock.spies.stroke.mock.calls.length;
    renderer.render({ frame: makeFrame(), ghost: null, copy: COPY });
    expect(mock.spies.stroke.mock.calls.length).toBe(callsBefore);
  });
});

describe('OrderBookDepthRenderer', () => {
  it('paints the symmetric ladder, spread band and trade pulse', () => {
    const canvas = createCanvas(360, 520);
    const renderer = new OrderBookDepthRenderer(canvas);
    renderer.resize(360, 520, 2);
    expect(canvas.width).toBe(720);
    expect(canvas.height).toBe(1040);

    const book = makeBook();
    const frame = makeFrame({
      book,
      lastTradePulse: { side: 'BUY', priceTick: book.bids[0].priceTick, qty: 9, tick: 120 },
    });

    expect(() => renderer.render({ frame, copy: COPY })).not.toThrow();

    expect(mock.spies.fillRect).toHaveBeenCalled();
    expect(mock.spies.strokeRect).toHaveBeenCalled();
    expect(mock.spies.fillText).toHaveBeenCalled();

    expect(mock.fills).toContain(CANVAS_THEME.askMm);
    expect(mock.fills).toContain(CANVAS_THEME.askOther);
    expect(mock.fills).toContain(CANVAS_THEME.bidMm);
    expect(mock.fills).toContain(CANVAS_THEME.bidOther);
    expect(mock.fills).toContain(CANVAS_THEME.highlightYellow);
    expect(mock.strokes).toContain(CANVAS_THEME.highlightYellow);
    expect(mock.spies.fillText).toHaveBeenCalledWith(
      'Spread: 0.4',
      expect.any(Number),
      expect.any(Number),
    );
    expect(mock.spies.fillText).toHaveBeenCalledWith(
      formatTickPrice(book.asks[0].priceTick),
      expect.any(Number),
      expect.any(Number),
    );
  });

  it('renders an empty book without throwing', () => {
    const renderer = new OrderBookDepthRenderer(createCanvas(300, 200));
    renderer.resize(300, 200, 1);
    const emptyBook = makeBook({ bids: [], asks: [], bestBidTick: null, bestAskTick: null, spreadTicks: 0 });
    expect(() =>
      renderer.render({
        frame: makeFrame({ book: emptyBook, metrics: makeMetrics({ spreadTicks: 0 }) }),
        copy: COPY,
      }),
    ).not.toThrow();
    expect(mock.spies.fillRect).toHaveBeenCalled();
    expect(mock.spies.fillText).toHaveBeenCalled();
  });

  it('switches the spread band to the withdrawal warning', () => {
    const renderer = new OrderBookDepthRenderer(createCanvas(360, 520));
    renderer.resize(360, 520, 1);
    renderer.render({
      frame: makeFrame({ metrics: makeMetrics({ mmWithdrawn: true }) }),
      copy: COPY,
    });

    expect(mock.spies.fillText).toHaveBeenCalledWith(
      COPY.events.MM_WITHDRAW,
      expect.any(Number),
      expect.any(Number),
    );
    expect(mock.fills.includes(CANVAS_THEME.askMm) || mock.fills.includes('#FF6B6B')).toBe(true);
  });

  it('stops painting after dispose', () => {
    const renderer = new OrderBookDepthRenderer(createCanvas(300, 300));
    renderer.resize(300, 300, 1);
    renderer.render({ frame: makeFrame(), copy: COPY });
    renderer.dispose();
    const callsBefore = mock.spies.fillRect.mock.calls.length;
    renderer.render({ frame: makeFrame(), copy: COPY });
    expect(mock.spies.fillRect.mock.calls.length).toBe(callsBefore);
  });
});

describe('render module boundaries', () => {
  it('has no react, engine or worker imports', () => {
    const files = Object.entries(renderSources);
    expect(files.length).toBeGreaterThanOrEqual(4);
    const paths = files.map(([path]) => path);
    for (const expected of ['theme.ts', 'priceChart.ts', 'orderBookChart.ts', 'index.ts']) {
      expect(paths.some((path) => path.endsWith(`/${expected}`) || path === `../${expected}`)).toBe(true);
    }

    for (const [path, source] of files) {
      expect(path.endsWith('.ts')).toBe(true);
      expect(source, `${path} must not import react`).not.toMatch(
        /from\s+['"]react['"]/,
      );
      expect(source, `${path} must not import engine`).not.toMatch(
        /['"][^'"]*\/engine(\/|['"])/,
      );
      expect(source, `${path} must not import worker`).not.toMatch(
        /['"][^'"]*\/worker(\/|['"])/,
      );
    }
  });
});
