import { useEffect, useRef, useState } from 'react';
import type { PerspectiveCopy, RenderFrame } from '@/types';
import { OrderBookDepthRenderer } from '@/render';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/neobrutalism';

export interface OrderBookPanelProps {
  subscribeFrame: (cb: (frame: RenderFrame) => void) => () => void;
  getLatestFrame: () => RenderFrame | null;
  copy: PerspectiveCopy;
}

/**
 * 盘口深度画布包装：与 ChartPanel 相同的直接帧驱动模式，
 * 保证 60fps 盘口脉冲完全不触发 React 重渲染。
 */
export function OrderBookPanel({
  subscribeFrame,
  getLatestFrame,
  copy,
}: OrderBookPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<OrderBookDepthRenderer | null>(null);
  const copyRef = useRef<PerspectiveCopy>(copy);
  const getLatestFrameRef = useRef(getLatestFrame);
  const hasFrameRef = useRef(false);

  copyRef.current = copy;
  getLatestFrameRef.current = getLatestFrame;

  const [hasFrame, setHasFrame] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const renderer = new OrderBookDepthRenderer(canvas);
    rendererRef.current = renderer;

    const markHasFrame = (): void => {
      if (hasFrameRef.current) return;
      hasFrameRef.current = true;
      setHasFrame(true);
    };

    const paint = (frame: RenderFrame): void => {
      renderer.render({ frame, copy: copyRef.current });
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

  // 暂停时切换视角，立即用最后一帧重绘盘口标题 / 图例。
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;

    const latest = getLatestFrameRef.current();
    if (!latest) return;

    renderer.render({ frame: latest, copy });
    if (!hasFrameRef.current) {
      hasFrameRef.current = true;
      setHasFrame(true);
    }
  }, [copy]);

  return (
    <Card data-tour="orderbook" className="flex min-h-0 flex-col overflow-hidden">
      <CardHeader className="flex-row items-center justify-between gap-2 px-3 py-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <CardTitle className="truncate text-sm">{copy.orderBookTitle}</CardTitle>
          {copy.chartHints?.orderBook ? (
            <span className="truncate text-[11px] leading-tight font-medium text-foreground/65">
              {copy.chartHints.orderBook}
            </span>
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
            aria-label={`${copy.orderBookTitle} / ${copy.bidLabel} / ${copy.askLabel}`}
          />
          {!hasFrame ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="border-2 border-border rounded-base bg-main px-3 py-1.5 font-mono text-[11px] font-bold text-main-foreground shadow-shadow">
                等待盘口快照…
              </span>
            </div>
          ) : null}
        </div>
      </CardContent>

      <div className="flex flex-wrap items-center gap-1.5 border-t-2 border-border px-3 py-1.5">
        <Badge variant="green" className="font-mono text-[10px]">
          {copy.mmLegend}
        </Badge>
        <Badge variant="neutral" className="font-mono text-[10px]">
          {copy.otherLegend}
        </Badge>
      </div>
    </Card>
  );
}
