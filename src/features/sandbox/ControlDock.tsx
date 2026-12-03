import { useState } from 'react';
import {
  Camera,
  Dices,
  Eraser,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  StepForward,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  PerspectiveCopy,
  SimulationParams,
  SpeedMultiplier,
  UiCopy,
} from '@/types';
import { Button, Slider } from '@/components/neobrutalism';

export interface ControlDockProps {
  params: SimulationParams;
  running: boolean;
  speed: SpeedMultiplier;
  hasGhost: boolean;
  copy: PerspectiveCopy;
  ui: UiCopy;
  onParamChange: <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K],
  ) => void;
  onTogglePlay: () => void;
  onStepOnce?: () => void;
  onReset: () => void;
  onSpeedChange: (speed: SpeedMultiplier) => void;
  onInjectShock: (deltaTicks: number) => void;
  onCaptureGhost: () => void;
  onClearGhost: () => void;
}

const SPEED_OPTIONS: readonly SpeedMultiplier[] = [0.5, 1, 2, 5];
const SHOCK_TICKS = 35;

/**
 * 底部控制坞：上行严格只放 3 个核心滑块，下行默认只露最常用播放/倍速/冲击，
 * Seed 与同种子残影收纳到「进阶对照」折叠区，降低初次上手视觉负担。
 */
export function ControlDock({
  params,
  running,
  speed,
  hasGhost,
  copy,
  ui,
  onParamChange,
  onTogglePlay,
  onStepOnce,
  onReset,
  onSpeedChange,
  onInjectShock,
  onCaptureGhost,
  onClearGhost,
}: ControlDockProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const randomizeSeed = (): void => {
    const nextSeed = 1 + Math.floor(Math.random() * 9999);
    onParamChange('seed', nextSeed);
  };

  const adjustSeed = (delta: number): void => {
    onParamChange('seed', Math.max(1, Math.round(params.seed) + delta));
  };

  const toggleInfinite = (): void => {
    onParamChange('arbInfinite', !params.arbInfinite);
  };

  return (
    <section
      data-tour="controls"
      aria-label={ui.controlsSectionAria}
      className="flex flex-col gap-2 border-2 border-border rounded-base bg-secondary-background p-2.5 shadow-shadow"
    >
      {/* 上行：严格 3 个核心滑块，等宽 3 列 */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
        <Slider
          label={copy.sliders.arbValve.label}
          value={params.arbValve}
          min={0}
          max={100}
          step={1}
          displayValue={
            params.arbInfinite ? '∞' : `${Math.round(params.arbValve)} / 100`
          }
          hint={copy.sliders.arbValve.hint}
          onChange={(value) => onParamChange('arbValve', value)}
          rightSlot={
            <Button
              size="sm"
              variant={params.arbInfinite ? 'success' : 'neutral'}
              active={params.arbInfinite}
              aria-pressed={params.arbInfinite}
              title={copy.sliders.arbValve.infiniteText}
              onClick={toggleInfinite}
              className="h-6 px-1.5 text-[10px] whitespace-nowrap"
            >
              {params.arbInfinite
                ? copy.sliders.arbValve.infiniteText
                : params.arbValve <= 0
                  ? copy.sliders.arbValve.lockedText
                  : ui.limitedMode}
            </Button>
          }
        />

        <Slider
          label={copy.sliders.feeRate.label}
          value={params.feeRate}
          min={0}
          max={0.05}
          step={0.001}
          displayValue={`${(params.feeRate * 100).toFixed(1)}%`}
          hint={copy.sliders.feeRate.hint}
          onChange={(value) => onParamChange('feeRate', value)}
        />

        <Slider
          label={copy.sliders.informedRatio.label}
          value={params.informedRatio}
          min={0}
          max={0.6}
          step={0.02}
          displayValue={`${Math.round(params.informedRatio * 100)}%`}
          hint={copy.sliders.informedRatio.hint}
          onChange={(value) => onParamChange('informedRatio', value)}
        />
      </div>

      {/* 下行：精简高频控制条 + 可折叠进阶对照工具 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-border pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={running ? 'neutral' : 'success'}
            onClick={onTogglePlay}
            title={running ? ui.pauseTitle : ui.playTitle}
          >
            {running ? (
              <Pause className="size-3.5" aria-hidden="true" />
            ) : (
              <Play className="size-3.5" aria-hidden="true" />
            )}
            {running ? ui.pause : ui.play}
          </Button>

          {onStepOnce ? (
            <Button
              size="sm"
              variant="neutral"
              onClick={onStepOnce}
              title={ui.stepOnceTitle}
            >
              <StepForward className="size-3.5" aria-hidden="true" />
              {ui.stepOnce}
            </Button>
          ) : null}

          <Button size="sm" variant="neutral" onClick={onReset} title={ui.resetTitle}>
            <RotateCcw className="size-3.5" aria-hidden="true" />
            {ui.reset}
          </Button>

          <div
            role="group"
            aria-label={ui.speedAria}
            className="inline-flex items-center gap-1"
          >
            {SPEED_OPTIONS.map((option) => (
              <Button
                key={option}
                size="sm"
                variant={speed === option ? 'default' : 'neutral'}
                active={speed === option}
                aria-pressed={speed === option}
                onClick={() => onSpeedChange(option)}
                className="h-7 px-2 font-mono text-[11px] tabular-nums"
              >
                {option}x
              </Button>
            ))}
          </div>

          <span
            className="mx-0.5 hidden h-6 w-0.5 bg-border sm:inline-block"
            aria-hidden="true"
          />

          <Button
            size="sm"
            variant="success"
            onClick={() => onInjectShock(SHOCK_TICKS)}
            title={copy.actions.shockUp}
          >
            <TrendingUp className="size-3.5" aria-hidden="true" />
            {copy.actions.shockUp}
          </Button>

          <Button
            size="sm"
            variant="danger"
            onClick={() => onInjectShock(-SHOCK_TICKS)}
            title={copy.actions.shockDown}
          >
            <TrendingDown className="size-3.5" aria-hidden="true" />
            {copy.actions.shockDown}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {showAdvanced || hasGhost ? (
            <>
              <div className="inline-flex items-center gap-1 border-2 border-border rounded-base bg-secondary-background px-1.5 py-0.5 shadow-shadow">
                <span className="font-mono text-[10px] leading-none font-bold text-foreground/55">
                  SEED
                </span>
                <span className="min-w-10 font-mono text-xs leading-none font-black tabular-nums">
                  #{Math.round(params.seed)}
                </span>
                <button
                  type="button"
                  aria-label={ui.seedDecAria}
                  title={ui.seedDecAria}
                  onClick={() => adjustSeed(-1)}
                  className="inline-flex size-5 items-center justify-center border-2 border-border rounded-[3px] bg-secondary-background text-foreground transition-colors hover:bg-main"
                >
                  <Minus className="size-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={ui.seedIncAria}
                  title={ui.seedIncAria}
                  onClick={() => adjustSeed(1)}
                  className="inline-flex size-5 items-center justify-center border-2 border-border rounded-[3px] bg-secondary-background text-foreground transition-colors hover:bg-main"
                >
                  <Plus className="size-3" aria-hidden="true" />
                </button>
              </div>

              <Button
                size="sm"
                variant="neutral"
                onClick={randomizeSeed}
                title={ui.randomSeedTitle}
              >
                <Dices className="size-3.5" aria-hidden="true" />
                {ui.randomSeed}
              </Button>

              {hasGhost ? (
                <Button
                  size="sm"
                  variant="neutral"
                  className="bg-accent-violet"
                  onClick={onClearGhost}
                  title={ui.clearGhostTitle}
                >
                  <Eraser className="size-3.5" aria-hidden="true" />
                  {ui.clearGhost}
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="neutral"
                  className="bg-accent-violet"
                  onClick={onCaptureGhost}
                  title={ui.captureGhostTitle}
                >
                  <Camera className="size-3.5" aria-hidden="true" />
                  {ui.captureGhost}
                </Button>
              )}
            </>
          ) : null}

          <Button
            size="sm"
            variant={showAdvanced ? 'default' : 'neutral'}
            active={showAdvanced}
            onClick={() => setShowAdvanced((v) => !v)}
            title={ui.advancedToolsTitle}
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            {ui.advancedTools}
          </Button>
        </div>
      </div>
    </section>
  );
}
