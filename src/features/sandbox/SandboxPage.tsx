import { useCallback, useEffect, useState } from 'react';
import { getPerspectiveCopy, getUiCopy } from '@/scenarios';
import { useSimulation } from './useSimulation';
import { HeaderBar } from './HeaderBar';
import { ScenarioCards } from './ScenarioCards';
import { KpiStrip } from './KpiStrip';
import { ChartPanel } from './ChartPanel';
import { OrderBookPanel } from './OrderBookPanel';
import { EventTicker } from './EventTicker';
import { ControlDock } from './ControlDock';
import { GuidedTour } from './GuidedTour';

const TOUR_SEEN_KEY = 'mm_sandbox_tour_seen_v1';

function shouldAutoOpenTour(): boolean {
  try {
    return window.localStorage.getItem(TOUR_SEEN_KEY) !== '1';
  } catch {
    return false;
  }
}

/**
 * 单屏仿真台总装页。
 *
 * 桌面端锁定 100vh 且禁止纵向滚动：顶栏、剧本卡、KPI、双图画布、
 * 事件播报与控制坞按序排布，主视觉网格用 flex-1 + min-h-0 吃满剩余高度，
 * 保证 1440×900 视口下一屏完整可见、无横向滚动条。
 */
export function SandboxPage() {
  const {
    perspective,
    locale,
    activeScenarioId,
    params,
    speed,
    running,
    uiMetrics,
    recentEvents,
    ghost,
    workerError,
    subscribeFrame,
    getLatestFrame,
    setPerspective,
    setLocale,
    loadScenario,
    updateParam,
    togglePlay,
    setRunning,
    stepOnce,
    reset,
    setSpeed,
    injectShock,
    captureGhost,
    clearGhost,
  } = useSimulation();

  const [tourOpen, setTourOpen] = useState<boolean>(() => shouldAutoOpenTour());

  // 导览打开时暂停仿真，让用户安心看清每个模块；关闭后自动恢复运行
  useEffect(() => {
    if (tourOpen) {
      setRunning(false);
    }
  }, [tourOpen, setRunning]);

  const markTourSeen = useCallback((): void => {
    try {
      window.localStorage.setItem(TOUR_SEEN_KEY, '1');
    } catch {
      // 隐私模式忽略存储异常
    }
  }, []);

  const handleCloseTour = useCallback((): void => {
    markTourSeen();
    setTourOpen(false);
    setRunning(true);
  }, [markTourSeen, setRunning]);

  const handleOpenTour = useCallback((): void => {
    setRunning(false);
    setTourOpen(true);
  }, [setRunning]);

  const handleStartValveExperiment = useCallback((): void => {
    markTourSeen();
    setTourOpen(false);
    loadScenario('valve_lock');
  }, [markTourSeen, loadScenario]);

  const copy = getPerspectiveCopy(perspective, locale);
  const ui = getUiCopy(locale);

  return (
    <div className="flex min-h-screen flex-col gap-2 bg-bg p-2.5 lg:h-screen lg:overflow-hidden">
      <HeaderBar
        perspective={perspective}
        locale={locale}
        copy={copy}
        ui={ui}
        onPerspectiveChange={setPerspective}
        onLocaleChange={setLocale}
        onOpenGuide={handleOpenTour}
      />

      <ScenarioCards
        activeScenarioId={activeScenarioId}
        perspective={perspective}
        locale={locale}
        ui={ui}
        onSelect={loadScenario}
      />

      <KpiStrip metrics={uiMetrics} copy={copy} ui={ui} />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 lg:grid-cols-12">
        <div className="grid min-h-0 lg:col-span-8">
          <ChartPanel
            subscribeFrame={subscribeFrame}
            getLatestFrame={getLatestFrame}
            ghost={ghost}
            copy={copy}
            ui={ui}
          />
        </div>
        <div className="grid min-h-0 lg:col-span-4">
          <OrderBookPanel
            subscribeFrame={subscribeFrame}
            getLatestFrame={getLatestFrame}
            copy={copy}
            ui={ui}
          />
        </div>
      </div>

      {workerError !== null ? (
        <div
          role="alert"
          className="flex items-center gap-2 border-2 border-border rounded-base bg-accent-red px-3 py-1.5 text-foreground shadow-shadow"
        >
          <span className="shrink-0 border-2 border-border rounded-[3px] bg-secondary-background px-1.5 py-0.5 font-mono text-[9px] leading-none font-black">
            WORKER ERROR
          </span>
          <p className="min-w-0 truncate font-mono text-[11px] leading-tight font-bold">
            {workerError}
          </p>
        </div>
      ) : null}

      <EventTicker
        events={recentEvents}
        perspective={perspective}
        locale={locale}
        ui={ui}
      />

      <ControlDock
        params={params}
        running={running}
        speed={speed}
        hasGhost={ghost !== null}
        copy={copy}
        ui={ui}
        onParamChange={updateParam}
        onTogglePlay={togglePlay}
        onStepOnce={stepOnce}
        onReset={reset}
        onSpeedChange={setSpeed}
        onInjectShock={injectShock}
        onCaptureGhost={captureGhost}
        onClearGhost={clearGhost}
      />

      <GuidedTour
        open={tourOpen}
        perspective={perspective}
        locale={locale}
        ui={ui}
        onClose={handleCloseTour}
        onStartValveExperiment={handleStartValveExperiment}
      />
    </div>
  );
}
