import { CANVAS_THEME, computePriceDomain, formatTickPrice } from './theme';
import type {
  GhostSeries,
  MarketEventKind,
  OhlcPoint,
  PerspectiveCopy,
  RenderFrame,
} from '../types';

export interface PriceChartRenderInput {
  frame: RenderFrame;
  ghost: GhostSeries | null;
  copy: PerspectiveCopy;
}

interface PlotRect {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

interface RenderGeometry {
  plot: PlotRect;
  tickStart: number;
  tickSpan: number;
  yFor: (tick: number) => number;
  xForTick: (tick: number) => number;
  xForPoint: (point: OhlcPoint) => number;
}

const GRID_ROWS = 4;
const GRID_COLUMNS = 6;
const EVENT_KINDS: readonly MarketEventKind[] = [
  'ARB_QUOTA_DEPLETED',
  'ARB_RESUMED',
  'MM_WITHDRAW',
  'VALUE_SHOCK',
];
const TAU = Math.PI * 2;

function truncateLabel(text: string, maxChars: number): string {
  const chars = Array.from(text);
  if (chars.length <= maxChars) return text;
  return `${chars.slice(0, Math.max(1, maxChars - 1)).join('')}…`;
}

function clipToPlot(ctx: CanvasRenderingContext2D, plot: PlotRect): void {
  ctx.beginPath();
  ctx.rect(plot.left, plot.top, plot.width, plot.height);
  ctx.clip();
}

function monoFont(size: number, weight = ''): string {
  return `${weight}${size}px ${CANVAS_THEME.fontMono}`;
}

/**
 * Canvas 2D renderer for the main price / NAV / corridor chart.
 *
 * Layer order is fixed: grid + axis → corridor band → premium/discount fill →
 * ghost curve → NAV dashed line → OHLC wicks + close line → event signs →
 * compact legend.
 */
export class PriceNavChartRenderer {
  private readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private width = 0;
  private height = 0;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = Math.max(0, canvas.width);
    this.height = Math.max(0, canvas.height);
  }

  resize(width: number, height: number, dpr = 1): void {
    const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
    const safeWidth = Math.max(1, Math.round(width));
    const safeHeight = Math.max(1, Math.round(height));
    this.width = safeWidth;
    this.height = safeHeight;
    this.canvas.width = Math.max(1, Math.round(safeWidth * safeDpr));
    this.canvas.height = Math.max(1, Math.round(safeHeight * safeDpr));
    this.canvas.style.width = `${safeWidth}px`;
    this.canvas.style.height = `${safeHeight}px`;
    this.ctx?.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
  }

  render(input: PriceChartRenderInput): void {
    const ctx = this.ctx;
    if (this.disposed || !ctx || this.width < 2 || this.height < 2) return;

    const { frame, ghost, copy } = input;
    const series = frame.series;
    const { width, height } = this;
    const domain = computePriceDomain(series, ghost);
    const domainSpan = Math.max(1e-6, domain.maxTick - domain.minTick);

    const plot: PlotRect = {
      left: Math.min(12, Math.max(0, width - 2)),
      top: Math.min(44, Math.max(0, height - 2)),
      right: Math.max(1, width - 68),
      bottom: Math.max(1, height - 24),
      width: 1,
      height: 1,
    };
    plot.right = Math.max(plot.left + 1, plot.right);
    plot.bottom = Math.max(plot.top + 1, plot.bottom);
    plot.width = plot.right - plot.left;
    plot.height = plot.bottom - plot.top;

    const first = series[0];
    const lastPoint = series[series.length - 1];
    const tickStart = first ? first.tickStart : 0;
    const tickEnd = lastPoint ? Math.max(lastPoint.tickEnd, tickStart + 1) : 1;
    const tickSpan = Math.max(1, tickEnd - tickStart);

    const yFor = (tick: number): number =>
      plot.top + (1 - (tick - domain.minTick) / domainSpan) * plot.height;
    const xForTick = (tick: number): number =>
      plot.left + ((tick - tickStart) / tickSpan) * plot.width;
    const xForPoint = (point: OhlcPoint): number =>
      xForTick((point.tickStart + point.tickEnd) / 2);

    const geometry: RenderGeometry = {
      plot,
      tickStart,
      tickSpan,
      yFor,
      xForTick,
      xForPoint,
    };

    this.drawBackground(ctx, width, height);
    this.drawGridAndAxis(ctx, geometry, domain, width);
    this.drawCorridor(ctx, geometry, series);
    this.drawPremiumDiscount(ctx, geometry, series);
    this.drawGhost(ctx, geometry, ghost, copy);
    this.drawNavLine(ctx, geometry, series);
    this.drawPriceAndWicks(ctx, geometry, series);
    this.drawRightAxisCallouts(ctx, geometry, series, width);
    this.drawEventSigns(ctx, geometry, frame.recentEvents, copy);
    this.drawLegend(ctx, geometry, copy);
  }

  dispose(): void {
    this.disposed = true;
    this.ctx = null;
  }

  // Layer 0 -----------------------------------------------------------------

  private drawBackground(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
  ): void {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = CANVAS_THEME.bg;
    ctx.fillRect(0, 0, width, height);
  }

  // Layer 1: grid + right-hand Y axis --------------------------------------

  private drawGridAndAxis(
    ctx: CanvasRenderingContext2D,
    geometry: RenderGeometry,
    domain: { minTick: number; maxTick: number },
    width: number,
  ): void {
    const { plot } = geometry;
    ctx.save();
    ctx.strokeStyle = CANVAS_THEME.grid;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);

    for (let row = 0; row <= GRID_ROWS; row += 1) {
      const y = plot.top + (plot.height * row) / GRID_ROWS;
      ctx.beginPath();
      ctx.moveTo(plot.left, y);
      ctx.lineTo(plot.right, y);
      ctx.stroke();
    }
    for (let column = 0; column <= GRID_COLUMNS; column += 1) {
      const x = plot.left + (plot.width * column) / GRID_COLUMNS;
      ctx.beginPath();
      ctx.moveTo(x, plot.top);
      ctx.lineTo(x, plot.bottom);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.font = monoFont(12, 'bold ');
    ctx.fillStyle = CANVAS_THEME.border;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const span = domain.maxTick - domain.minTick;
    for (let row = 0; row <= GRID_ROWS; row += 1) {
      const y = plot.top + (plot.height * row) / GRID_ROWS;
      const tick = domain.maxTick - (span * row) / GRID_ROWS;
      ctx.fillText(formatTickPrice(tick), width - 8, y);
    }
    ctx.restore();
  }

  // Layer 2: no-arbitrage corridor ------------------------------------------

  private drawCorridor(
    ctx: CanvasRenderingContext2D,
    geometry: RenderGeometry,
    series: OhlcPoint[],
  ): void {
    if (series.length === 0) return;
    const { plot, yFor, xForPoint } = geometry;

    const xs = series.map(xForPoint);
    const upper = series.map((point) => yFor(point.navTick + point.arbBandTicks));
    const lower = series.map((point) => yFor(point.navTick - point.arbBandTicks));

    const bandXs = xs.length === 1 ? [plot.left, plot.right] : xs;
    const bandUpper = upper.length === 1 ? [upper[0], upper[0]] : upper;
    const bandLower = lower.length === 1 ? [lower[0], lower[0]] : lower;

    ctx.save();
    clipToPlot(ctx, plot);

    ctx.beginPath();
    ctx.moveTo(bandXs[0], bandUpper[0]);
    for (let index = 1; index < bandXs.length; index += 1) {
      ctx.lineTo(bandXs[index], bandUpper[index]);
    }
    for (let index = bandXs.length - 1; index >= 0; index -= 1) {
      ctx.lineTo(bandXs[index], bandLower[index]);
    }
    ctx.closePath();
    ctx.fillStyle = CANVAS_THEME.corridorFill;
    ctx.fill();

    ctx.strokeStyle = CANVAS_THEME.corridorStroke;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(bandXs[0], bandUpper[0]);
    for (let index = 1; index < bandXs.length; index += 1) {
      ctx.lineTo(bandXs[index], bandUpper[index]);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bandXs[0], bandLower[0]);
    for (let index = 1; index < bandXs.length; index += 1) {
      ctx.lineTo(bandXs[index], bandLower[index]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Layer 3: premium / discount shading -------------------------------------

  private drawPremiumDiscount(
    ctx: CanvasRenderingContext2D,
    geometry: RenderGeometry,
    series: OhlcPoint[],
  ): void {
    if (series.length === 0) return;
    const { plot, yFor, xForPoint } = geometry;
    const pairCount = series.length === 1 ? 1 : series.length - 1;

    ctx.save();
    clipToPlot(ctx, plot);
    for (let index = 0; index < pairCount; index += 1) {
      const start = series[index];
      const end = series.length === 1 ? start : series[index + 1];
      const x1 = series.length === 1 ? plot.left : xForPoint(start);
      const x2 = series.length === 1 ? plot.right : xForPoint(end);
      const averageGap =
        (start.closeTick - start.navTick + (end.closeTick - end.navTick)) / 2;
      if (Math.abs(averageGap) < 1e-9) continue;

      ctx.beginPath();
      ctx.moveTo(x1, yFor(start.navTick));
      ctx.lineTo(x1, yFor(start.closeTick));
      ctx.lineTo(x2, yFor(end.closeTick));
      ctx.lineTo(x2, yFor(end.navTick));
      ctx.closePath();
      ctx.fillStyle =
        averageGap > 0 ? CANVAS_THEME.premiumFill : CANVAS_THEME.discountFill;
      ctx.fill();
    }
    ctx.restore();
  }

  // Layer 4: ghost curve ----------------------------------------------------

  private drawGhost(
    ctx: CanvasRenderingContext2D,
    geometry: RenderGeometry,
    ghost: GhostSeries | null,
    copy: PerspectiveCopy,
  ): void {
    if (!ghost || ghost.points.length === 0) return;
    const { plot, xForTick, yFor } = geometry;

    ctx.save();
    clipToPlot(ctx, plot);
    ctx.strokeStyle = CANVAS_THEME.ghostLine;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ghost.points.forEach((point, index) => {
      const x = xForTick(point.tick);
      const y = yFor(point.closeTick);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.font = monoFont(12, 'bold ');
    ctx.fillStyle = CANVAS_THEME.ghostLine;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncateLabel(ghost.label || copy.ghostLabel, 18), plot.right, 20);
    ctx.restore();
  }

  // Layer 5: external true value line ---------------------------------------

  private drawNavLine(
    ctx: CanvasRenderingContext2D,
    geometry: RenderGeometry,
    series: OhlcPoint[],
  ): void {
    if (series.length === 0) return;
    const { plot, xForPoint, yFor } = geometry;
    const xs = series.map(xForPoint);
    const bandXs = xs.length === 1 ? [plot.left, plot.right] : xs;

    ctx.save();
    clipToPlot(ctx, plot);
    ctx.strokeStyle = CANVAS_THEME.navLine;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    bandXs.forEach((x, index) => {
      const navTick = series[Math.min(index, series.length - 1)].navTick;
      const y = yFor(navTick);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Layer 6: OHLC wicks + close price line ----------------------------------

  private drawPriceAndWicks(
    ctx: CanvasRenderingContext2D,
    geometry: RenderGeometry,
    series: OhlcPoint[],
  ): void {
    if (series.length === 0) return;
    const { plot, yFor, xForPoint } = geometry;

    ctx.save();
    clipToPlot(ctx, plot);

    ctx.strokeStyle = CANVAS_THEME.border;
    ctx.lineWidth = 1;
    for (const point of series) {
      const x = xForPoint(point);
      ctx.beginPath();
      ctx.moveTo(x, yFor(point.highTick));
      ctx.lineTo(x, yFor(point.lowTick));
      ctx.stroke();
    }

    ctx.strokeStyle = CANVAS_THEME.priceLine;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    series.forEach((point, index) => {
      const x = xForPoint(point);
      const y = yFor(point.closeTick);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    const finalPoint = series[series.length - 1];
    const finalX = xForPoint(finalPoint);
    const finalY = yFor(finalPoint.closeTick);
    ctx.beginPath();
    ctx.arc(finalX, finalY, 4, 0, TAU);
    ctx.fillStyle = CANVAS_THEME.priceLine;
    ctx.fill();
    ctx.restore();
  }

  // Layer 6.5: right-axis live price & NAV callout pills -------------------

  private drawRightAxisCallouts(
    ctx: CanvasRenderingContext2D,
    geometry: RenderGeometry,
    series: OhlcPoint[],
    width: number,
  ): void {
    if (series.length === 0) return;
    const { plot, yFor } = geometry;
    const last = series[series.length - 1];
    const pillW = Math.max(48, width - plot.right - 6);
    const pillH = 20;
    const pillX = plot.right + 4;

    const clampY = (rawY: number): number =>
      Math.max(plot.top + pillH / 2, Math.min(plot.bottom - pillH / 2, rawY));

    const navY = clampY(yFor(last.navTick));
    let priceY = clampY(yFor(last.closeTick));
    // 防止两个实时价格胶囊完全重叠
    if (Math.abs(priceY - navY) < pillH + 2) {
      priceY =
        priceY <= navY
          ? Math.max(plot.top + pillH / 2, navY - pillH - 2)
          : Math.min(plot.bottom - pillH / 2, navY + pillH + 2);
    }

    const drawPill = (
      centerY: number,
      bg: string,
      fg: string,
      text: string,
    ): void => {
      const top = centerY - pillH / 2;
      ctx.save();
      ctx.fillStyle = bg;
      ctx.fillRect(pillX, top, pillW, pillH);
      ctx.strokeStyle = CANVAS_THEME.border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pillX, top, pillW, pillH);
      ctx.fillStyle = fg;
      ctx.font = monoFont(11, 'bold ');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, pillX + pillW / 2, centerY);
      ctx.restore();
    };

    drawPill(navY, CANVAS_THEME.navLine, '#FFFFFF', formatTickPrice(last.navTick));
    drawPill(
      priceY,
      CANVAS_THEME.priceLine,
      CANVAS_THEME.highlightYellow,
      formatTickPrice(last.closeTick),
    );
  }

  // Layer 7: event signs ----------------------------------------------------

  private drawEventSigns(
    ctx: CanvasRenderingContext2D,
    geometry: RenderGeometry,
    events: RenderFrame['recentEvents'],
    copy: PerspectiveCopy,
  ): void {
    const { plot, tickStart, tickSpan, xForTick } = geometry;
    const tickEnd = tickStart + tickSpan;
    const visible = events.filter(
      (event) =>
        EVENT_KINDS.includes(event.kind) &&
        event.tick >= tickStart &&
        event.tick <= tickEnd,
    );
    if (visible.length === 0) return;

    // 限制同时展示最近 6 个清晰标牌，防止密集堆叠遮挡曲线
    const shown = visible.slice(-6);
    const occupiedPerRow: number[] = [-Infinity, -Infinity, -Infinity];
    const signHeight = 25;

    for (const event of shown) {
      const anchorX = Math.min(
        plot.right - 2,
        Math.max(plot.left + 2, xForTick(event.tick)),
      );
      const label =
        copy.eventBadges?.[event.kind] ??
        truncateLabel(copy.events[event.kind] ?? '', 10);

      ctx.save();
      ctx.font = monoFont(12, 'bold ');
      // 优先信任真实测量宽度以兼容英文标牌；单测 mock 仅返回 12 时按字符数兜底。
      const measured = ctx.measureText(label).width;
      const fallbackWidth = Math.min(120, Array.from(label).length * 9);
      const labelWidth = measured < 20 ? fallbackWidth : Math.ceil(measured);
      const signWidth = Math.max(76, labelWidth + 20);
      const signX = Math.max(
        plot.left + 4,
        Math.min(plot.right - signWidth - 4, anchorX - signWidth / 2),
      );

      // 自动寻找不碰撞的行槽（最多 3 层）
      let rowIndex = 0;
      for (let candidate = 0; candidate < occupiedPerRow.length; candidate += 1) {
        if (signX >= occupiedPerRow[candidate] + 6) {
          rowIndex = candidate;
          break;
        }
        rowIndex = candidate;
      }
      occupiedPerRow[rowIndex] = signX + signWidth;
      const signY = plot.top + 6 + rowIndex * (signHeight + 6);

      const isQuota = event.kind === 'ARB_QUOTA_DEPLETED';
      const isResumed = event.kind === 'ARB_RESUMED';
      const isShock = event.kind === 'VALUE_SHOCK';
      const fillBg = isQuota
        ? CANVAS_THEME.highlightYellow
        : isResumed
          ? CANVAS_THEME.bidMm
          : isShock
            ? CANVAS_THEME.navLine
            : CANVAS_THEME.askMm;
      const textFg = isQuota || isResumed ? CANVAS_THEME.border : '#FFFFFF';

      // 硬偏移阴影（Neobrutalism 质感）
      ctx.fillStyle = CANVAS_THEME.border;
      ctx.fillRect(signX + 2, signY + 2, signWidth, signHeight);

      ctx.fillStyle = fillBg;
      ctx.fillRect(signX, signY, signWidth, signHeight);
      ctx.strokeStyle = CANVAS_THEME.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(signX, signY, signWidth, signHeight);

      ctx.beginPath();
      ctx.moveTo(anchorX, signY + signHeight + 2);
      ctx.lineTo(anchorX, plot.bottom);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = textFg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, signX + signWidth / 2, signY + signHeight / 2 + 0.5);
      ctx.restore();
    }
  }

  // Layer 8: readable legend ------------------------------------------------

  private drawLegend(
    ctx: CanvasRenderingContext2D,
    geometry: RenderGeometry,
    copy: PerspectiveCopy,
  ): void {
    const { plot } = geometry;
    const items = [
      { color: CANVAS_THEME.priceLine, label: copy.priceSeriesLabel, dashed: false },
      { color: CANVAS_THEME.navLine, label: copy.navSeriesLabel, dashed: true },
      { color: CANVAS_THEME.corridorFill, label: copy.corridorLabel, dashed: false },
      {
        color: CANVAS_THEME.premiumFill,
        label: copy.premiumLegend ?? '溢价区',
        dashed: false,
      },
      {
        color: CANVAS_THEME.discountFill,
        label: copy.discountLegend ?? '折价区',
        dashed: false,
      },
    ];

    ctx.save();
    ctx.font = monoFont(12, 'bold ');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    let cursorX = plot.left;
    const centerY = 20;

    for (const item of items) {
      const label = item.label;
      const textWidth = Math.max(
        ctx.measureText(label).width,
        Array.from(label).length * 10,
      );
      if (cursorX + 18 + textWidth > plot.right - 90) {
        break;
      }

      if (item.dashed) {
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(cursorX, centerY);
        ctx.lineTo(cursorX + 16, centerY);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = item.color;
        ctx.fillRect(cursorX, centerY - 5, 14, 10);
        ctx.strokeStyle = CANVAS_THEME.border;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cursorX, centerY - 5, 14, 10);
      }

      ctx.fillStyle = CANVAS_THEME.border;
      ctx.fillText(label, cursorX + 20, centerY + 0.5);
      cursorX += 20 + textWidth + 16;
    }
    ctx.restore();
  }
}
