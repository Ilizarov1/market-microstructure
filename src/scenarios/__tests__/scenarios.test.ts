import { describe, expect, it } from 'vitest';
import type { Locale, PerspectiveId, ScenarioId } from '../../types/scenario';
import type { MarketEvent, MarketEventKind } from '../../types/simulation';
import {
  PERSPECTIVES,
  PERSPECTIVES_BY_LOCALE,
  SCENARIO_COPY_BY_LOCALE,
  SCENARIO_PRESETS,
  UI_COPY,
  formatMarketEvent,
  getPerspectiveCopy,
  getScenarioCopy,
  getScenarioPreset,
  getTourSteps,
  getUiCopy,
} from '..';

const PERSPECTIVE_IDS: PerspectiveId[] = ['finance', 'game'];

const LOCALES: Locale[] = ['zh', 'en'];

const SCENARIO_IDS: ScenarioId[] = [
  'valve_lock',
  'friction_phase',
  'toxic_crash',
  'free_sandbox',
];

const EVENT_KINDS: MarketEventKind[] = [
  'ARB_QUOTA_DEPLETED',
  'ARB_RESUMED',
  'ARB_EXECUTED',
  'MM_WITHDRAW',
  'MM_RECOVER',
  'VALUE_SHOCK',
  'LIQUIDITY_EXHAUSTED',
];

function collectStrings(
  value: unknown,
  path: string,
  out: Array<{ path: string; text: string }>,
): void {
  if (typeof value === 'string') {
    out.push({ path, text: value });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectStrings(item, `${path}[${index}]`, out));
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      collectStrings(child, `${path}.${key}`, out);
    }
  }
}

function makeEvent(kind: MarketEventKind, tick = 128): MarketEvent {
  return {
    id: 1,
    tick,
    kind,
    priceTick: 1032,
    navTick: 1000,
    deltaTicks: kind === 'VALUE_SHOCK' ? -45 : undefined,
  };
}

describe('M4 双世界观词典', () => {
  it('finance 与 game 两个词典的所有字段均为非空字符串', () => {
    for (const perspective of PERSPECTIVE_IDS) {
      const strings: Array<{ path: string; text: string }> = [];
      collectStrings(PERSPECTIVES[perspective], perspective, strings);

      expect(strings.length).toBeGreaterThan(0);
      for (const { path, text } of strings) {
        expect(text.trim(), `${path} 不应为空字符串`).not.toBe('');
      }
    }
  });

  it('两个视角都覆盖全部 7 种 MarketEventKind', () => {
    for (const perspective of PERSPECTIVE_IDS) {
      const eventTexts = PERSPECTIVES[perspective].events;
      expect(Object.keys(eventTexts).sort()).toEqual([...EVENT_KINDS].sort());
      for (const kind of EVENT_KINDS) {
        expect(eventTexts[kind].trim()).not.toBe('');
      }
    }
  });

  it('视角 id 与词典键一致', () => {
    for (const perspective of PERSPECTIVE_IDS) {
      expect(PERSPECTIVES[perspective].id).toBe(perspective);
    }
  });
});

describe('M4 formatMarketEvent', () => {
  it('7 种事件在双视角下均包含 tick 编号且文案不同', () => {
    for (const kind of EVENT_KINDS) {
      const event = makeEvent(kind);
      const financeText = formatMarketEvent(event, 'finance');
      const gameText = formatMarketEvent(event, 'game');

      expect(financeText).toContain('[T#128]');
      expect(gameText).toContain('[T#128]');
      expect(financeText).not.toBe(gameText);
      expect(financeText).toContain(PERSPECTIVES.finance.events[kind]);
      expect(gameText).toContain(PERSPECTIVES.game.events[kind]);
    }
  });

  it('输出包含格式化后的价格与净值，VALUE_SHOCK 额外带跳变幅度', () => {
    const text = formatMarketEvent(makeEvent('VALUE_SHOCK', 45), 'finance');
    expect(text).toContain('103.2');
    expect(text).toContain('100.0');
    expect(text).toContain('-4.5');
  });
});

describe('M4 预设剧本', () => {
  it('精确包含 4 个剧本 id', () => {
    expect(SCENARIO_PRESETS).toHaveLength(4);
    expect(SCENARIO_PRESETS.map((preset) => preset.id)).toEqual([
      'valve_lock',
      'friction_phase',
      'toxic_crash',
      'free_sandbox',
    ]);
  });

  it('所有剧本参数都在合法边界内', () => {
    for (const { id, params } of SCENARIO_PRESETS) {
      expect(params.feeRate, `${id}.feeRate`).toBeGreaterThanOrEqual(0);
      expect(params.feeRate, `${id}.feeRate`).toBeLessThanOrEqual(0.05);
      expect(params.informedRatio, `${id}.informedRatio`).toBeGreaterThanOrEqual(0);
      expect(params.informedRatio, `${id}.informedRatio`).toBeLessThanOrEqual(0.6);
      expect(params.arbValve, `${id}.arbValve`).toBeGreaterThanOrEqual(0);
      expect(params.arbValve, `${id}.arbValve`).toBeLessThanOrEqual(100);
      expect(params.buyBias, `${id}.buyBias`).toBeGreaterThanOrEqual(0.35);
      expect(params.buyBias, `${id}.buyBias`).toBeLessThanOrEqual(0.75);
      expect(Number.isInteger(params.seed), `${id}.seed`).toBe(true);
      expect(params.ticksPerSecond, `${id}.ticksPerSecond`).toBeGreaterThan(0);
    }
  });

  it('toxic_crash 配置第 45 tick 的 -45 ticks 定时冲击', () => {
    expect(getScenarioPreset('toxic_crash').scheduledShock).toEqual({
      atTick: 45,
      deltaTicks: -45,
    });
  });

  it('每个剧本的双视角卡片文案均非空', () => {
    for (const { id, copy } of SCENARIO_PRESETS) {
      for (const perspective of PERSPECTIVE_IDS) {
        const card = copy[perspective];
        for (const field of ['name', 'badge', 'summary', 'watchFor'] as const) {
          expect(card[field].trim(), `${id}.${perspective}.${field}`).not.toBe('');
        }
      }
    }
  });

  it('getScenarioPreset 返回对应剧本，未知 id 抛错', () => {
    for (const preset of SCENARIO_PRESETS) {
      expect(getScenarioPreset(preset.id)).toBe(preset);
    }
    expect(() => getScenarioPreset('missing' as never)).toThrow(/Unknown scenario preset/);
  });
});

describe('I1 双语词典层', () => {
  it('zh / en 的 UI_COPY 全部字段均为非空字符串', () => {
    for (const locale of LOCALES) {
      const strings: Array<{ path: string; text: string }> = [];
      collectStrings(UI_COPY[locale], locale, strings);

      expect(strings.length).toBeGreaterThan(0);
      for (const { path, text } of strings) {
        expect(text.trim(), `${path} 不应为空字符串`).not.toBe('');
      }
      expect(getUiCopy(locale)).toBe(UI_COPY[locale]);
    }
  });

  it('zh / en 的 PERSPECTIVES_BY_LOCALE 全部字段均为非空字符串', () => {
    for (const locale of LOCALES) {
      for (const perspective of PERSPECTIVE_IDS) {
        const copy = PERSPECTIVES_BY_LOCALE[locale][perspective];
        const strings: Array<{ path: string; text: string }> = [];
        collectStrings(copy, `${locale}.${perspective}`, strings);

        expect(strings.length).toBeGreaterThan(0);
        for (const { path, text } of strings) {
          expect(text.trim(), `${path} 不应为空字符串`).not.toBe('');
        }
        expect(copy.id).toBe(perspective);
        expect(getPerspectiveCopy(perspective, locale)).toBe(copy);
      }
    }
  });

  it('zh 词典直接复用 PERSPECTIVES，且补齐 4 个新增字段', () => {
    expect(PERSPECTIVES_BY_LOCALE.zh).toBe(PERSPECTIVES);
    expect(getPerspectiveCopy('finance')).toBe(PERSPECTIVES.finance);

    for (const perspective of PERSPECTIVE_IDS) {
      const copy = PERSPECTIVES[perspective];
      expect(copy.premiumLegend?.trim()).not.toBe('');
      expect(copy.discountLegend?.trim()).not.toBe('');
      expect(copy.orderBookColumns?.price.trim()).not.toBe('');
      expect(copy.orderBookColumns?.depth.trim()).not.toBe('');
      expect(copy.orderBookColumns?.qty.trim()).not.toBe('');
      expect(copy.spreadTooltip?.title.trim()).not.toBe('');
      expect(copy.spreadTooltip?.body.trim()).not.toBe('');
    }
  });

  it('中文核心术语完整保留，英文术语专业地道', () => {
    expect(PERSPECTIVES.finance.kpi.arbValve).toBe('AP 套利额度（QDII 外汇额度）');
    expect(PERSPECTIVES.finance.sliders.arbValve.label).toBe(
      'AP 套利额度（QDII 外汇额度）',
    );
    expect(PERSPECTIVES.game.switchLabel).toBe('网游拍卖行');
    expect(PERSPECTIVES.game.appSubtitle).toContain('强化石');
    expect(PERSPECTIVES.game.sliders.arbValve.label).toBe('官方限购补货额度');
    expect(PERSPECTIVES.game.kpi.inventory).toBe('倒爷压货量');
    expect(PERSPECTIVES.game.sliders.informedRatio.label).toBe('测试服泄密党占比');

    const enFinance = PERSPECTIVES_BY_LOCALE.en.finance;
    const enGame = PERSPECTIVES_BY_LOCALE.en.game;
    expect(enFinance.kpi.arbValve).toContain('QDII FX Quota');
    expect(enFinance.appTitle).toContain('QDII ETF');
    expect(enGame.switchLabel).toBe('MMO Auction House');
    expect(enGame.appTitle).toContain('MMO Auction House');
    expect(enGame.sliders.arbValve.label).toMatch(/Restock Quota/i);
    expect(enGame.eventBadges?.ARB_QUOTA_DEPLETED).toBe('Sold Out!');
    expect(enFinance.eventBadges?.VALUE_SHOCK).toBe('NAV Shock!');
  });

  it('zh / en 的 SCENARIO_COPY_BY_LOCALE 全部字段均为非空字符串', () => {
    for (const locale of LOCALES) {
      for (const id of SCENARIO_IDS) {
        for (const perspective of PERSPECTIVE_IDS) {
          const card = SCENARIO_COPY_BY_LOCALE[locale][id][perspective];
          for (const field of ['name', 'badge', 'summary', 'watchFor'] as const) {
            expect(
              card[field].trim(),
              `${locale}.${id}.${perspective}.${field}`,
            ).not.toBe('');
          }
          expect(getScenarioCopy(id, perspective, locale)).toBe(card);
        }
      }
    }

    expect(getScenarioCopy('valve_lock', 'finance')).toBe(
      getScenarioPreset('valve_lock').copy.finance,
    );
  });

  it('zh / en 的 getTourSteps 均为完整 4 步且字段非空', () => {
    const targets = ['chart', 'orderbook', 'kpi', 'controls'] as const;

    for (const locale of LOCALES) {
      for (const perspective of PERSPECTIVE_IDS) {
        const steps = getTourSteps(perspective, locale);
        expect(steps).toHaveLength(4);
        expect(steps.map((step) => step.target)).toEqual([...targets]);

        for (const [index, step] of steps.entries()) {
          expect(step.badge.trim(), `${locale}.${perspective}[${index}].badge`)
            .not.toBe('');
          expect(step.title.trim(), `${locale}.${perspective}[${index}].title`)
            .not.toBe('');
          expect(step.takeaway.trim(), `${locale}.${perspective}[${index}].takeaway`)
            .not.toBe('');
          expect(step.bullets.length).toBe(3);
          for (const bullet of step.bullets) {
            expect(bullet.colorClass.trim()).not.toBe('');
            expect(bullet.text.trim()).not.toBe('');
          }
        }
      }
    }

    expect(getTourSteps('finance')[0]).toBe(getTourSteps('finance', 'zh')[0]);
  });

  it('formatMarketEvent 默认输出中文，英文输出英文且两语文案不同', () => {
    for (const kind of EVENT_KINDS) {
      const event = makeEvent(kind);
      const zhText = formatMarketEvent(event, 'finance');
      const enText = formatMarketEvent(event, 'finance', 'en');

      expect(zhText).toBe(formatMarketEvent(event, 'finance', 'zh'));
      expect(enText).not.toBe(zhText);
      expect(zhText).toContain('场内价');
      expect(zhText).toContain('净值');
      expect(enText).toContain('Price');
      expect(enText).toContain('NAV');
      expect(enText).not.toMatch(/[\u4e00-\u9fff]/);
      expect(enText).toContain(PERSPECTIVES_BY_LOCALE.en.finance.events[kind]);

      const enGameText = formatMarketEvent(event, 'game', 'en');
      expect(enGameText).toContain('AH Price');
      expect(enGameText).toContain('Ref Value');
      expect(enGameText).not.toMatch(/[\u4e00-\u9fff]/);
      expect(enGameText).not.toBe(enText);
    }
  });

  it('英文 VALUE_SHOCK 使用英文 Shock 标签', () => {
    const text = formatMarketEvent(makeEvent('VALUE_SHOCK', 45), 'finance', 'en');
    expect(text).toContain('Shock -4.5');
  });
});
