import { PRICE_SCALE } from '../types';
import { CANVAS_THEME, formatTickPrice } from './theme';
import type { BookLevel, PerspectiveCopy, RenderFrame } from '../types';

export interface OrderBookRenderInput {
  frame: RenderFrame;
  copy: PerspectiveCopy;
}

const VISIBLE_LEVELS = 7;
const DANGER_RED = '#FF6B6B';

function truncateLabel(text: string, maxChars: number): string {
  const chars = Array.from(text);
  if (chars.length <= maxChars) return text;
  return `${chars.slice(0, Math.max(1, maxChars - 1)).join('')}…`;
}

function monoFont(size: number, weight = ''): string {
  return `${weight}${size}px ${CANVAS_THEME.fontMono}`;
}

/**
 * Canvas 2D renderer for the symmetric order-book ladder.
 *
 * Top half: up to 10 asks (best ask nearest the middle). Middle: spread /
 * circuit-breaker band. Bottom half: up to 10 bids (best bid nearest the
 * middle). Every row is a stacked mmQty + otherQty bar with a hard black edge.
 */
export class OrderBookDepthRenderer {
  private readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private width = 0;
  private height = 0;
  private disposed = false;
  private blinkPhase = false;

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

  render(input: OrderBookRenderInput): void {
    const ctx = this.ctx;
    if (this.disposed || !ctx || this.width < 2 || this.height < 2) return;

    const { frame, copy } = input;
    const book = frame.book;
    const metrics = frame.metrics;
    const { width, height } = this;

    const pad = 10;
    const headerHeight = Math.max(20, Math.min(26, height * 0.08));
    const bandHeight = Math.max(26, Math.min(34, height * 0.1));
    const bodyHeight = Math.max(2, height - headerHeight - bandHeight);
    const halfHeight = bodyHeight / 2;
    const rowHeight = halfHeight / VISIBLE_LEVELS;

    const asks = book.asks.slice(0, VISIBLE_LEVELS);
    const bids = book.bids.slice(0, VISIBLE_LEVELS);
    const maxQty = Math.max(
      1,
      ...asks.map((level) => level.totalQty),
      ...bids.map((level) => level.totalQty),
    );

    const priceColumnWidth = Math.min(72, width * 0.24);
    const qtyColumnWidth = Math.min(54, width * 0.18);
    const barLeft = pad + priceColumnWidth;
    const barMaxWidth = Math.max(1, width - pad * 2 - priceColumnWidth - qtyColumnWidth);
    const rowFont = Math.max(11, Math.min(13, Math.floor(rowHeight * 0.62)));

    this.drawBackground(ctx, width, height);

    const askTop = headerHeight + halfHeight;
    const bidTop = askTop + bandHeight;

    asks.forEach((level, index) => {
      const rowY = askTop - (index + 1) * rowHeight;
      this.drawLevelRow(ctx, level, rowY, rowHeight, 'ask', {
        barLeft,
        barMaxWidth,
        maxQty,
        rowFont,
        priceColumnWidth,
        qtyColumnWidth,
        pad,
        width,
      });
    });

    bids.forEach((level, index) => {
      const rowY = bidTop + index * rowHeight;
      this.drawLevelRow(ctx, level, rowY, rowHeight, 'bid', {
        barLeft,
        barMaxWidth,
        maxQty,
        rowFont,
        priceColumnWidth,
        qtyColumnWidth,
        pad,
        width,
      });
    });

    if (asks.length === 0) {
      this.drawEmptyRow(ctx, pad, headerHeight, width - pad * 2, halfHeight, rowFont);
    }
    if (bids.length === 0) {
      this.drawEmptyRow(ctx, pad, bidTop, width - pad * 2, halfHeight, rowFont);
    }

    this.drawSpreadBand(ctx, {
      pad,
      width,
      bandY: askTop,
      bandHeight,
      spreadTicks: book.spreadTicks,
      withdrawn: metrics.mmWithdrawn,
      copy,
    });

    this.drawTradePulse(ctx, {
      pulse: frame.lastTradePulse,
      asks,
      bids,
      headerHeight,
      halfHeight,
      bandHeight,
      rowHeight,
      pad,
      width,
    });

    this.drawHeader(ctx, {
      copy,
      width,
      headerHeight,
      pad,
      fontPx: Math.max(11, Math.min(12, Math.floor(headerHeight * 0.55))),
    });
  }

  /** 返回中间 Spread 状态条在画布内的 CSS 像素位置，供外部叠放交互 ? 提示图标。 */
  getSpreadBandRect(): { top: number; height: number; pad: number } {
    const pad = 10;
    const height = Math.max(2, this.height);
    const headerHeight = Math.max(20, Math.min(26, height * 0.08));
    const bandHeight = Math.max(26, Math.min(34, height * 0.1));
    const bodyHeight = Math.max(2, height - headerHeight - bandHeight);
    const halfHeight = bodyHeight / 2;
    return {
      top: headerHeight + halfHeight,
      height: bandHeight,
      pad,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.ctx = null;
  }

  // -------------------------------------------------------------------------

  private drawBackground(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
  ): void {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = CANVAS_THEME.bg;
    ctx.fillRect(0, 0, width, height);
  }

  private drawLevelRow(
    ctx: CanvasRenderingContext2D,
    level: BookLevel,
    rowY: number,
    rowHeight: number,
    side: 'ask' | 'bid',
    layout: {
      barLeft: number;
      barMaxWidth: number;
      maxQty: number;
      rowFont: number;
      priceColumnWidth: number;
      qtyColumnWidth: number;
      pad: number;
      width: number;
    },
  ): void {
    const {
      barLeft,
      barMaxWidth,
      maxQty,
      rowFont,
      pad,
      width,
    } = layout;
    const centerY = rowY + rowHeight / 2;
    const totalQty = Math.max(0, level.totalQty);
    const barWidth =
      totalQty > 0 ? Math.max(1, (totalQty / maxQty) * barMaxWidth) : 0;
    const mmWidth = totalQty > 0
      ? Math.min(barWidth, barWidth * (Math.max(0, level.mmQty) / totalQty))
      : 0;
    const otherWidth = Math.max(0, barWidth - mmWidth);
    const barHeight = Math.max(4, Math.min(18, rowHeight - 4));
    const barY = rowY + (rowHeight - barHeight) / 2;

    if (barWidth > 0) {
      ctx.fillStyle = side === 'ask' ? CANVAS_THEME.askMm : CANVAS_THEME.bidMm;
      ctx.fillRect(barLeft, barY, mmWidth, barHeight);
      ctx.fillStyle =
        side === 'ask' ? CANVAS_THEME.askOther : CANVAS_THEME.bidOther;
      ctx.fillRect(barLeft + mmWidth, barY, otherWidth, barHeight);
      ctx.strokeStyle = CANVAS_THEME.border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(barLeft, barY, barWidth, barHeight);
    }

    ctx.font = monoFont(rowFont, 'bold ');
    ctx.textBaseline = 'middle';
    ctx.fillStyle = CANVAS_THEME.border;
    ctx.textAlign = 'left';
    ctx.fillText(formatTickPrice(level.priceTick), pad, centerY);
    ctx.textAlign = 'right';
    ctx.fillText(String(totalQty), width - pad, centerY);
  }

  private drawEmptyRow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    fontPx: number,
  ): void {
    ctx.save();
    ctx.font = monoFont(fontPx);
    ctx.fillStyle = CANVAS_THEME.grid;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('—', x + width / 2, y + height / 2);
    ctx.restore();
  }

  private drawSpreadBand(
    ctx: CanvasRenderingContext2D,
    options: {
      pad: number;
      width: number;
      bandY: number;
      bandHeight: number;
      spreadTicks: number;
      withdrawn: boolean;
      copy: PerspectiveCopy;
    },
  ): void {
    const { pad, width, bandY, bandHeight, spreadTicks, withdrawn, copy } = options;
    const bandWidth = width - pad * 2;
    this.blinkPhase = !this.blinkPhase;

    ctx.save();
    if (withdrawn) {
      ctx.fillStyle = this.blinkPhase ? CANVAS_THEME.askMm : DANGER_RED;
    } else {
      ctx.fillStyle = CANVAS_THEME.highlightYellow;
    }
    ctx.fillRect(pad, bandY, bandWidth, bandHeight);
    ctx.strokeStyle = CANVAS_THEME.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, bandY, bandWidth, bandHeight);

    const safeSpread = Number.isFinite(spreadTicks) ? spreadTicks : 0;
    const text = withdrawn
      ? copy.eventBadges?.MM_WITHDRAW ?? truncateLabel(copy.events.MM_WITHDRAW, 24)
      : `Spread: ${(safeSpread / PRICE_SCALE).toFixed(1)}`;
    ctx.fillStyle = withdrawn ? '#FFFFFF' : CANVAS_THEME.border;
    ctx.font = monoFont(
      Math.max(12, Math.min(14, Math.floor(bandHeight * 0.48))),
      'bold ',
    );
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, pad + bandWidth / 2, bandY + bandHeight / 2);
    ctx.restore();
  }

  private drawTradePulse(
    ctx: CanvasRenderingContext2D,
    options: {
      pulse: RenderFrame['lastTradePulse'];
      asks: BookLevel[];
      bids: BookLevel[];
      headerHeight: number;
      halfHeight: number;
      bandHeight: number;
      rowHeight: number;
      pad: number;
      width: number;
    },
  ): void {
    const {
      pulse,
      asks,
      bids,
      headerHeight,
      halfHeight,
      bandHeight,
      rowHeight,
      pad,
      width,
    } = options;
    if (!pulse) return;

    const levels = pulse.side === 'SELL' ? asks : bids;
    const index = levels.findIndex((level) => level.priceTick === pulse.priceTick);
    if (index < 0) return;

    const askTop = headerHeight + halfHeight;
    const rowY =
      pulse.side === 'SELL'
        ? askTop - (index + 1) * rowHeight
        : askTop + bandHeight + index * rowHeight;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 220, 88, 0.22)';
    ctx.fillRect(pad, rowY, width - pad * 2, rowHeight);
    ctx.strokeStyle = CANVAS_THEME.highlightYellow;
    ctx.lineWidth = 3;
    ctx.strokeRect(pad + 1, rowY + 1, width - pad * 2 - 2, rowHeight - 2);
    ctx.restore();
  }

  private drawHeader(
    ctx: CanvasRenderingContext2D,
    options: {
      copy: PerspectiveCopy;
      width: number;
      headerHeight: number;
      pad: number;
      fontPx: number;
    },
  ): void {
    const { copy, width, headerHeight, pad, fontPx } = options;
    const columns = copy.orderBookColumns;
    ctx.save();
    ctx.font = monoFont(fontPx, 'bold ');
    ctx.fillStyle = CANVAS_THEME.border;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(columns?.price ?? '价格', pad, headerHeight / 2);
    ctx.textAlign = 'center';
    ctx.fillText(
      columns?.depth ?? `上${copy.askLabel} · 下${copy.bidLabel}`,
      width / 2,
      headerHeight / 2,
    );
    ctx.textAlign = 'right';
    ctx.fillText(columns?.qty ?? '挂单量', width - pad, headerHeight / 2);
    ctx.restore();
  }
}
