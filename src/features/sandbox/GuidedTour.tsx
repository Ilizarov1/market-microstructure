import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, Play, X } from 'lucide-react';
import type { PerspectiveId } from '@/types';
import { Button } from '@/components/neobrutalism';

export interface GuidedTourProps {
  open: boolean;
  perspective: PerspectiveId;
  onClose: () => void;
  onStartValveExperiment: () => void;
}

interface TourStep {
  target: 'chart' | 'orderbook' | 'kpi' | 'controls';
  badge: string;
  title: string;
  bullets: Array<{ colorClass: string; text: string }>;
  takeaway: string;
}

function buildSteps(perspective: PerspectiveId): TourStep[] {
  const isFinance = perspective === 'finance';
  return [
    {
      target: 'chart',
      badge: '第 1 / 4 步 · 看主图',
      title: isFinance
        ? '左图：看「市场价」有没有甩开「真实净值」'
        : '左图：看「拍卖行价」有没有甩开「官方原价」',
      bullets: [
        {
          colorClass: 'bg-foreground',
          text: isFinance
            ? '黑色实线 = 场内此刻真金白银的成交价'
            : '黑色实线 = 拍卖行此刻玩家的真实成交价',
        },
        {
          colorClass: 'bg-accent-blue',
          text: isFinance
            ? '蓝色虚线 = 资产真实的“锚”（外部净值 NAV）'
            : '蓝色虚线 = 道具真实的“锚”（官方商城原价 / 真实估值）',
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
      title: isFinance
        ? '右图：看买卖挂单和「闪崩」前兆'
        : '右图：看拍卖行挂单和「砸盘闪崩」前兆',
      bullets: [
        {
          colorClass: 'bg-accent-red',
          text: isFinance
            ? '上半区红条 = 卖盘挂单（有人想卖），深红是做市商挂的'
            : '上半区红条 = 出售单，深红是拍卖行倒爷挂的货',
        },
        {
          colorClass: 'bg-accent-green',
          text: isFinance
            ? '下半区绿条 = 买盘挂单（有人想买），深绿是做市商挂的'
            : '下半区绿条 = 求购单，深绿是倒爷挂的托底收购盘',
        },
        {
          colorClass: 'bg-main',
          text: '中间黄条是买卖价差；一旦变红闪烁「撤单」，说明做市商/倒爷吓跑了，盘口会被瞬间砸穿！',
        },
      ],
      takeaway: '盘口柱子越厚，价格越稳；柱子一空，几笔小单就能砸出闪崩针尖。',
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
          text: isFinance
            ? '做市商库存：进度条冲向两端红线(±32)就会触发风控撤单'
            : '倒爷压货量：冲向两端红线(±32)倒爷怕版本削弱砸手里，会直接撤单跑路',
        },
        {
          colorClass: 'bg-accent-green',
          text: isFinance
            ? 'AP 套利额度（QDII 外汇额度）：有额度时机构可按净值原价进货压回高价；归零变红 = 暂停申购断供，再高溢价也没人压得住'
            : '商城限购补货量：归零变红 = 官方限购卖光，拍卖行黄牛价再高也没人能压住',
        },
      ],
      takeaway: '任意一张卡片右上角都有「?」图标，随时悬停或点击即可看人话解释。',
    },
    {
      target: 'controls',
      badge: '第 4 / 4 步 · 亲手做个 15 秒实验',
      title: '下面 3 个滑块就是整个市场的「开关」',
      bullets: [
        {
          colorClass: 'bg-accent-green',
          text: isFinance
            ? '滑块 1 — AP 套利额度（QDII 外汇额度）：拉到 0，立刻亲眼看 ETF 溢价火箭起飞'
            : '滑块 1（限购补货额度）：拉到 0，立刻亲眼看拍卖行物价彻底起飞',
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
  ];
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * 4 步聚光灯新手导览：高亮对应页面区域并用大白话讲清「看什么、代表什么、怎么玩」。
 */
export function GuidedTour({
  open,
  perspective,
  onClose,
  onStartValveExperiment,
}: GuidedTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);

  const steps = buildSteps(perspective);
  const current = steps[stepIndex] ?? steps[0];

  useEffect(() => {
    if (!open) {
      setStepIndex(0);
      return;
    }

    const measure = (): void => {
      const el = document.querySelector<HTMLElement>(
        `[data-tour="${current.target}"]`,
      );
      if (!el) {
        setRect(null);
        return;
      }
      const box = el.getBoundingClientRect();
      setRect({
        top: Math.max(4, box.top - 4),
        left: Math.max(4, box.left - 4),
        width: box.width + 8,
        height: box.height + 8,
      });
    };

    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
    };
  }, [open, current.target]);

  if (!open) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  // 智能决定说明卡片落在高亮区的哪一侧，避免挡住被讲解的区域
  const cardPositionClass =
    current.target === 'chart'
      ? 'right-6 top-1/2 -translate-y-1/2'
      : current.target === 'orderbook'
        ? 'left-6 top-1/2 -translate-y-1/2'
        : current.target === 'kpi'
          ? 'left-1/2 top-[240px] -translate-x-1/2'
          : 'left-1/2 top-[130px] -translate-x-1/2';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="新手界面导览"
      className="fixed inset-0 z-50"
    >
      {/* 柔和暗色遮罩，点击空白可关闭 */}
      <div
        className="absolute inset-0 bg-black/45"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 目标区域电光黄高亮聚光框 */}
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-base border-4 border-main shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] transition-all duration-200"
          style={{
            top: `${rect.top}px`,
            left: `${rect.left}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
          }}
        />
      ) : null}

      {/* Neobrutalism 引导气泡卡 */}
      <div
        className={`fixed z-10 w-[min(440px,calc(100vw-24px))] border-2 border-border rounded-base bg-secondary-background p-4 text-foreground shadow-[6px_6px_0px_0px_#000] transition-all duration-200 ${cardPositionClass}`}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 border-2 border-border rounded-base bg-main px-2 py-0.5 font-mono text-xs font-black text-main-foreground">
            <Compass className="size-3.5" aria-hidden="true" />
            {current.badge}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭导览"
            className="inline-flex size-7 items-center justify-center border-2 border-border rounded-base bg-secondary-background font-bold transition-colors hover:bg-accent-red"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <h2 className="mb-2.5 text-base leading-snug font-black">
          {current.title}
        </h2>

        <ul className="mb-3 flex flex-col gap-2">
          {current.bullets.map((item) => (
            <li
              key={item.text}
              className="flex items-start gap-2 text-xs leading-relaxed font-semibold"
            >
              <span
                className={`mt-1.5 inline-block size-2.5 shrink-0 border-2 border-border ${item.colorClass}`}
                aria-hidden="true"
              />
              <span>{item.text}</span>
            </li>
          ))}
        </ul>

        <p className="mb-4 border-2 border-border rounded-base bg-bg px-2.5 py-2 text-xs leading-relaxed font-medium text-foreground/85">
          {current.takeaway}
        </p>

        <div className="flex items-center justify-between gap-2">
          <Button size="sm" variant="neutral" onClick={onClose}>
            跳过
          </Button>

          <div className="flex items-center gap-1.5">
            {!isFirst ? (
              <Button
                size="sm"
                variant="neutral"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                上一步
              </Button>
            ) : null}

            {!isLast ? (
              <Button
                size="sm"
                variant="default"
                onClick={() =>
                  setStepIndex((prev) => Math.min(steps.length - 1, prev + 1))
                }
              >
                下一步
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                size="sm"
                variant="success"
                onClick={onStartValveExperiment}
              >
                <Play className="size-3.5" aria-hidden="true" />
                直接开始实验 1
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
