import { describe, expect, it } from 'vitest';
import type { PerspectiveId } from '../../types/scenario';
import type { MarketEvent, MarketEventKind } from '../../types/simulation';
import {
  PERSPECTIVES,
  SCENARIO_PRESETS,
  formatMarketEvent,
  getScenarioPreset,
} from '..';

const PERSPECTIVE_IDS: PerspectiveId[] = ['finance', 'game'];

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
