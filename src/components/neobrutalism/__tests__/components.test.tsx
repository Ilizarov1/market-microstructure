// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Progress,
  Slider,
  Switch,
} from '../index';

afterEach(() => {
  cleanup();
});

function progressFill(bar: HTMLElement): HTMLElement {
  const spans = bar.querySelectorAll('span');
  const fill = spans[spans.length - 1];
  if (!(fill instanceof HTMLElement)) {
    throw new Error('progress fill not found');
  }
  return fill;
}

describe('Button', () => {
  it.each(['default', 'neutral', 'danger', 'success', 'blue', 'noShadow'] as const)(
    'renders %s variant with neobrutalism border',
    (variant) => {
      render(<Button variant={variant}>Variant {variant}</Button>);
      const button = screen.getByRole('button', { name: `Variant ${variant}` });
      expect(button).toHaveClass('border-2', 'border-border');
      if (variant !== 'noShadow') {
        expect(button).toHaveClass('shadow-shadow');
      }
    },
  );

  it('fires onClick and applies the mechanical press classes', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Run</Button>);
    const button = screen.getByRole('button', { name: 'Run' });
    expect(button).toHaveClass(
      'hover:translate-x-[2px]',
      'hover:translate-y-[2px]',
      'active:translate-x-boxShadowX',
      'active:translate-y-boxShadowY',
      'active:shadow-none',
    );
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('keeps the pressed look when active', () => {
    render(<Button active>Locked</Button>);
    const button = screen.getByRole('button', { name: 'Locked' });
    expect(button).toHaveClass('translate-x-[2px]', 'translate-y-[2px]', 'shadow-none');
    expect(button).not.toHaveClass('shadow-shadow');
  });

  it('does not fire onClick while disabled', () => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} disabled>
        Disabled
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Disabled' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Slider', () => {
  it('renders label, display value and hint, and reports numeric changes', () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="套利阀门"
        value={30}
        min={0}
        max={100}
        step={1}
        displayValue="30"
        hint="拖动观察溢价"
        onChange={onChange}
      />,
    );

    expect(screen.getByText('套利阀门')).toBeInTheDocument();
    expect(screen.getByText('30')).toBeInTheDocument();
    expect(screen.getByText('拖动观察溢价')).toBeInTheDocument();

    const input = screen.getByRole('slider');
    expect(input).toHaveClass('nb-slider', 'border-2', 'border-border');
    fireEvent.change(input, { target: { value: '42' } });
    expect(onChange).toHaveBeenCalledWith(42);
  });

  it('renders the right slot inside the header', () => {
    render(
      <Slider
        label="阀门"
        value={0}
        min={0}
        max={100}
        step={1}
        displayValue="∞"
        rightSlot={<Button size="sm">无限</Button>}
        onChange={() => undefined}
      />,
    );
    expect(screen.getByRole('button', { name: '无限' })).toBeInTheDocument();
  });
});

describe('Switch', () => {
  it('toggles aria-checked and notifies the change', () => {
    const onCheckedChange = vi.fn();
    const { rerender } = render(
      <Switch
        checked={false}
        onCheckedChange={onCheckedChange}
        leftLabel="金融 ETF"
        rightLabel="游戏交易行"
        ariaLabel="切换视角"
      />,
    );

    const toggle = screen.getByRole('switch', { name: '切换视角' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveClass('border-2', 'border-border');

    fireEvent.click(toggle);
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    rerender(
      <Switch
        checked
        onCheckedChange={onCheckedChange}
        leftLabel="金融 ETF"
        rightLabel="游戏交易行"
        ariaLabel="切换视角"
      />,
    );
    expect(screen.getByRole('switch', { name: '切换视角' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});

describe('Progress', () => {
  it('clamps a single-direction bar within 0-100%', () => {
    const { rerender } = render(<Progress value={120} max={100} />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveClass('border-2', 'border-border');
    expect(progressFill(bar).style.width).toBe('100%');

    rerender(<Progress value={-20} max={100} />);
    expect(progressFill(screen.getByRole('progressbar')).style.width).toBe('0%');

    rerender(<Progress value={40} max={100} />);
    expect(progressFill(screen.getByRole('progressbar')).style.width).toBe('40%');
  });

  it('renders negative bidirectional inventory to the left of the center axis', () => {
    render(<Progress bidirectional value={-20} min={-40} max={40} />);
    const fill = progressFill(screen.getByRole('progressbar'));
    expect(Number.parseFloat(fill.style.left)).toBeCloseTo(25, 5);
    expect(Number.parseFloat(fill.style.width)).toBeCloseTo(25, 5);
  });

  it('renders positive bidirectional inventory to the right of the center axis', () => {
    const { rerender } = render(<Progress bidirectional value={20} min={-40} max={40} />);
    let fill = progressFill(screen.getByRole('progressbar'));
    expect(Number.parseFloat(fill.style.left)).toBeCloseTo(50, 5);
    expect(Number.parseFloat(fill.style.width)).toBeCloseTo(25, 5);

    rerender(<Progress bidirectional value={999} min={-40} max={40} />);
    fill = progressFill(screen.getByRole('progressbar'));
    expect(Number.parseFloat(fill.style.left)).toBeCloseTo(50, 5);
    expect(Number.parseFloat(fill.style.width)).toBeCloseTo(50, 5);
    expect(Number.parseFloat(fill.style.width)).toBeLessThanOrEqual(50);
  });

  it('marks danger state when the threshold is crossed', () => {
    const { rerender } = render(<Progress value={10} max={100} dangerThreshold={20} />);
    expect(progressFill(screen.getByRole('progressbar'))).toHaveClass('bg-accent-red');

    rerender(<Progress value={60} max={100} dangerThreshold={20} />);
    expect(progressFill(screen.getByRole('progressbar'))).toHaveClass('bg-accent-green');

    rerender(
      <Progress value={-35} min={-40} max={40} bidirectional dangerThreshold={32} />,
    );
    expect(progressFill(screen.getByRole('progressbar'))).toHaveClass('bg-accent-red');
  });
});

describe('neobrutalism primitives', () => {
  it('Badge variants all keep the hard border', () => {
    for (const variant of ['main', 'neutral', 'green', 'red', 'blue', 'violet'] as const) {
      const { unmount } = render(<Badge variant={variant}>KPI {variant}</Badge>);
      expect(screen.getByText(`KPI ${variant}`)).toHaveClass('border-2', 'border-border');
      unmount();
    }
  });

  it('Card and its sections expose neobrutalism surfaces', () => {
    render(
      <Card data-testid="card">
        <CardHeader>
          <CardTitle>卡片标题</CardTitle>
        </CardHeader>
        <CardContent>卡片内容</CardContent>
      </Card>,
    );
    const card = screen.getByTestId('card');
    expect(card).toHaveClass('border-2', 'border-border', 'shadow-shadow');
  });
});
