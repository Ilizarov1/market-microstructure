import { PERSPECTIVES } from '@/scenarios';
import { useSimulation } from './useSimulation';
import { HeaderBar } from './HeaderBar';
import { ScenarioCards } from './ScenarioCards';
import { KpiStrip } from './KpiStrip';
import { ChartPanel } from './ChartPanel';
import { OrderBookPanel } from './OrderBookPanel';
import { EventTicker } from './EventTicker';
import { ControlDock } from './ControlDock';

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
    loadScenario,
    updateParam,
    togglePlay,
    reset,
    setSpeed,
    injectShock,
    captureGhost,
    clearGhost,
  } = useSimulation();

  const copy = PERSPECTIVES[perspective];

  return (
    <div className="flex min-h-screen flex-col gap-2 bg-bg p-2.5 lg:h-screen lg:overflow-hidden">
      <HeaderBar
        perspective={perspective}
        copy={copy}
        onPerspectiveChange={setPerspective}
      />

      <ScenarioCards
        activeScenarioId={activeScenarioId}
        perspective={perspective}
        onSelect={loadScenario}
      />

      <KpiStrip metrics={uiMetrics} copy={copy} />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 lg:grid-cols-12">
        <div className="grid min-h-0 lg:col-span-8">
          <ChartPanel
            subscribeFrame={subscribeFrame}
            getLatestFrame={getLatestFrame}
            ghost={ghost}
            copy={copy}
          />
        </div>
        <div className="grid min-h-0 lg:col-span-4">
          <OrderBookPanel
            subscribeFrame={subscribeFrame}
            getLatestFrame={getLatestFrame}
            copy={copy}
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

      <EventTicker events={recentEvents} perspective={perspective} />

      <ControlDock
        params={params}
        running={running}
        speed={speed}
        hasGhost={ghost !== null}
        copy={copy}
        onParamChange={updateParam}
        onTogglePlay={togglePlay}
        onReset={reset}
        onSpeedChange={setSpeed}
        onInjectShock={injectShock}
        onCaptureGhost={captureGhost}
        onClearGhost={clearGhost}
      />
    </div>
  );
}
