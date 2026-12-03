import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, Play, X } from 'lucide-react';
import type { Locale, PerspectiveId, UiCopy } from '@/types';
import { getTourSteps } from '@/scenarios';
import { Button } from '@/components/neobrutalism';

export interface GuidedTourProps {
  open: boolean;
  perspective: PerspectiveId;
  locale: Locale;
  ui: UiCopy;
  onClose: () => void;
  onStartValveExperiment: () => void;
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
  locale,
  ui,
  onClose,
  onStartValveExperiment,
}: GuidedTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);

  const steps = getTourSteps(perspective, locale);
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
      aria-label={ui.tourDialogAria}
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
            aria-label={ui.tourCloseAria}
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
            {ui.tourSkip}
          </Button>

          <div className="flex items-center gap-1.5">
            {!isFirst ? (
              <Button
                size="sm"
                variant="neutral"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                {ui.tourPrev}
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
                {ui.tourNext}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                size="sm"
                variant="success"
                onClick={onStartValveExperiment}
              >
                <Play className="size-3.5" aria-hidden="true" />
                {ui.tourStartExp1}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
