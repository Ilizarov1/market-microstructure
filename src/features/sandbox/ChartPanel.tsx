import { useEffect, useRef, useState } from 'react';
import type { GhostSeries, PerspectiveCopy, RenderFrame, UiCopy } from '@/types';
import { PriceNavChartRenderer } from '@/render';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/neobrutalism';

export interface ChartPanelProps {
  subscribeFrame: (cb: (frame: RenderFrame) => void) => () => void;
  getLatestFrame: () => RenderFrame | null;
  ghost: GhostSeries | null;
  copy: PerspectiveCopy;
  ui: UiCopy;
}

/**
 * 主价格 / NAV / 无套利走廊画布包装。
 *
 * 高频帧通过 subscribeFrame 直接送入 Canvas 渲染器，绝不写入 React state；
 * 只有「是否有首帧」这种一次性的 UI 状态会触发重渲染。
 */
export function ChartPanel({
  subscribeFrame,
  getLatestFrame,
  ghost,
  copy,
  ui,
}: ChartPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<PriceNavChartRenderer | null>(null);
  const ghostRef = useRef<GhostSeries | null>(ghost);
  const copyRef = useRef<PerspectiveCopy>(copy);
  const getLatestFrameRef = useRef(getLatestFrame);
  const hasFrameRef = useRef(false);

  // 渲染回调始终读取最新一份 props，避免因视角/残影切换而反复重建订阅。
  ghostRef.current = ghost;
  copyRef.current = copy;
  getLatestFrameRef.current = getLatestFrame;

  const [hasFrame, setHasFrame] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const renderer = new PriceNavChartRenderer(canvas);
    rendererRef.current = renderer;

    const markHasFrame = (): void => {
      if (hasFrameRef.current) return;
      hasFrameRef.current = true;
      setHasFrame(true);
    };

    const paint = (frame: RenderFrame): void => {
      renderer.render({
        frame,
        ghost: ghostRef.current,
        copy: copyRef.current,
      });
      markHasFrame();
    };

    const resize = (): void => {
      const rect = container.getBoundingClientRect();
      const width = rect.width || container.clientWidth;
      const height = rect.height || container.clientHeight;
      if (width < 2 || height < 2) return;

      renderer.resize(width, height, window.devicePixelRatio || 1);

      const latest = getLatestFrameRef.current();
      if (latest) paint(latest);
    };

    resize();

    const observer = new ResizeObserver(() => {
      resize();
    });
    observer.observe(container);

    const unsubscribe = subscribeFrame((frame) => {
      paint(frame);
    });

    return () => {
      unsubscribe();
      observer.disconnect();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [subscribeFrame]);

  // 暂停状态下切换视角或增删残影，也要立刻用最后一帧刷新画布图例。
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;

    const latest = getLatestFrameRef.current();
    if (!latest) return;

    renderer.render({ frame: latest, ghost, copy });
    if (!hasFrameRef.current) {
      hasFrameRef.current = true;
      setHasFrame(true);
    }
  }, [copy, ghost]);

  return (
    <Card data-tour="chart" className="flex min-h-0 flex-col overflow-hidden">
      <CardHeader className="flex-row items-center justify-between gap-2 px-3 py-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <CardTitle className="shrink-0 text-sm">{copy.priceSeriesLabel}</CardTitle>
          {copy.chartHints?.price ? (
            <span className="hidden truncate text-xs font-medium text-foreground/65 md:inline">
              {copy.chartHints.price}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {ghost ? (
            <Badge variant="violet" className="font-mono text-[10px]">
              {copy.ghostLabel}
            </Badge>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="relative flex min-h-0 flex-1 p-0">
        <div
          ref={containerRef}
          className="relative min-h-[260px] w-full flex-1 overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            className="absolute inset-0 block h-full w-full"
            role="img"
            aria-label={`${copy.priceSeriesLabel} / ${copy.navSeriesLabel} / ${copy.corridorLabel}`}
          />
          {!hasFrame ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="border-2 border-border rounded-base bg-main px-3 py-1.5 font-mono text-[11px] font-bold text-main-foreground shadow-shadow">
                {ui.waitingFrame}
              </span>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
