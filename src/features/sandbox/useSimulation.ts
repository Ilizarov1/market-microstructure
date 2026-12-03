import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  GhostSeries,
  Locale,
  MarketEvent,
  PerspectiveId,
  RenderFrame,
  ScenarioId,
  SimulationMetrics,
  SimulationParams,
  SpeedMultiplier,
} from '@/types';
import { getScenarioPreset, getUiCopy } from '@/scenarios';
import { SimWorkerClient } from '@/worker';

/** KPI 条与事件播报条的 UI 刷新节流窗口（毫秒）。 */
const UI_SYNC_INTERVAL_MS = 100;

const DEFAULT_SCENARIO_ID: ScenarioId = 'free_sandbox';
const DEFAULT_PERSPECTIVE: PerspectiveId = 'finance';
const DEFAULT_SPEED: SpeedMultiplier = 1;

/** 语言偏好持久化键与默认值；切换语言绝不重置仿真。 */
const LOCALE_STORAGE_KEY = 'mm_sandbox_locale_v1';
const DEFAULT_LOCALE: Locale = 'zh';

function readStoredLocale(): Locale {
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === 'en'
      ? 'en'
      : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

function applyDocumentLocale(locale: Locale): void {
  document.title = getUiCopy(locale).docTitle;
  document.documentElement.lang = locale === 'en' ? 'en' : 'zh-CN';
}

export interface UseSimulationResult {
  perspective: PerspectiveId;
  locale: Locale;
  activeScenarioId: ScenarioId;
  params: SimulationParams;
  speed: SpeedMultiplier;
  running: boolean;
  uiMetrics: SimulationMetrics | null;
  recentEvents: MarketEvent[];
  ghost: GhostSeries | null;
  workerError: string | null;
  subscribeFrame: (listener: (frame: RenderFrame) => void) => () => void;
  getLatestFrame: () => RenderFrame | null;
  setPerspective: (perspective: PerspectiveId) => void;
  setLocale: (next: Locale) => void;
  loadScenario: (id: ScenarioId) => void;
  updateParam: <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K],
  ) => void;
  togglePlay: () => void;
  setRunning: (nextRunning: boolean) => void;
  stepOnce: () => void;
  reset: () => void;
  setSpeed: (speed: SpeedMultiplier) => void;
  injectShock: (deltaTicks: number) => void;
  captureGhost: () => void;
  clearGhost: () => void;
}

/**
 * 仿真台状态编排 Hook。
 *
 * 高频帧只写入 frameRef 并通过 listener 列表直接分发给 Canvas；
 * React state 仅按 ~100ms 节流接收指标与近期事件，避免整条 series 进入渲染树。
 */
export function useSimulation(): UseSimulationResult {
  const [perspective, setPerspectiveState] = useState<PerspectiveId>(
    DEFAULT_PERSPECTIVE,
  );
  const [locale, setLocaleState] = useState<Locale>(() => readStoredLocale());
  const [activeScenarioId, setActiveScenarioId] =
    useState<ScenarioId>(DEFAULT_SCENARIO_ID);
  const [params, setParams] = useState<SimulationParams>(
    () => getScenarioPreset(DEFAULT_SCENARIO_ID).params,
  );
  const [speed, setSpeedState] = useState<SpeedMultiplier>(DEFAULT_SPEED);
  const [running, setRunningState] = useState(false);
  const [uiMetrics, setUiMetrics] = useState<SimulationMetrics | null>(null);
  const [recentEvents, setRecentEvents] = useState<MarketEvent[]>([]);
  const [ghost, setGhost] = useState<GhostSeries | null>(null);
  const [workerError, setWorkerError] = useState<string | null>(null);

  const paramsRef = useRef(params);
  const runningRef = useRef(running);
  const frameRef = useRef<RenderFrame | null>(null);
  const listenersRef = useRef<Set<(frame: RenderFrame) => void>>(new Set());
  const clientRef = useRef<SimWorkerClient | null>(null);
  const scheduledShockRef = useRef<{
    atTick: number;
    deltaTicks: number;
  } | null>(null);
  const shockFiredRef = useRef(false);
  const uiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingUiFrameRef = useRef<RenderFrame | null>(null);
  const lastUiSyncRef = useRef(0);

  paramsRef.current = params;
  runningRef.current = running;

  // 语言只影响文案层：同步 <html lang> 与标题，不触碰 worker / 仿真 tick。
  useEffect(() => {
    applyDocumentLocale(locale);
  }, [locale]);

  /** 把最近一帧的指标与事件写入 React state（由节流定时器触发）。 */
  const flushUi = useCallback((): void => {
    uiTimerRef.current = null;
    const frame = pendingUiFrameRef.current;
    if (!frame) {
      return;
    }
    pendingUiFrameRef.current = null;
    lastUiSyncRef.current = Date.now();
    setUiMetrics(frame.metrics);
    setRecentEvents(frame.recentEvents);
  }, []);

  const handleFrame = useCallback(
    (frame: RenderFrame): void => {
      frameRef.current = frame;

      // 剧本定时冲击：跨过触发 tick 后只注入一次，reset / 切剧本时重置标记。
      const scheduled = scheduledShockRef.current;
      if (
        scheduled !== null &&
        !shockFiredRef.current &&
        frame.metrics.tick >= scheduled.atTick
      ) {
        shockFiredRef.current = true;
        clientRef.current?.injectShock(scheduled.deltaTicks);
      }

      // 高频画布订阅：直接分发，完全不经过 React。
      listenersRef.current.forEach((listener) => {
        listener(frame);
      });

      // KPI / 播报条节流同步，保证暂停时的最后一帧也能落进 UI。
      pendingUiFrameRef.current = frame;
      if (uiTimerRef.current === null) {
        const elapsed = Date.now() - lastUiSyncRef.current;
        const delay =
          elapsed >= UI_SYNC_INTERVAL_MS ? 0 : UI_SYNC_INTERVAL_MS - elapsed;
        uiTimerRef.current = setTimeout(flushUi, delay);
      }
    },
    [flushUi],
  );

  useEffect(() => {
    const client = new SimWorkerClient(handleFrame, (message) => {
      setWorkerError(message);
    });
    clientRef.current = client;

    client.init(paramsRef.current);
    client.start();
    runningRef.current = true;
    setRunningState(true);

    return () => {
      client.dispose();
      clientRef.current = null;
      listenersRef.current.clear();
      if (uiTimerRef.current !== null) {
        clearTimeout(uiTimerRef.current);
        uiTimerRef.current = null;
      }
      pendingUiFrameRef.current = null;
    };
  }, [handleFrame]);

  const subscribeFrame = useCallback(
    (listener: (frame: RenderFrame) => void): (() => void) => {
      listenersRef.current.add(listener);
      return () => {
        listenersRef.current.delete(listener);
      };
    },
    [],
  );

  const getLatestFrame = useCallback((): RenderFrame | null => {
    return frameRef.current;
  }, []);

  /** 纯 UI 视角切换：绝不重置仿真，暂停时也立即更新双世界观文案。 */
  const setPerspective = useCallback((next: PerspectiveId): void => {
    setPerspectiveState(next);
  }, []);

  /** 纯 UI 语言切换：持久化偏好，绝不调用 client.reset()。 */
  const setLocale = useCallback((next: Locale): void => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // 隐私模式忽略存储异常
    }
    applyDocumentLocale(next);
  }, []);

  const loadScenario = useCallback((id: ScenarioId): void => {
    const preset = getScenarioPreset(id);
    const nextParams: SimulationParams = { ...preset.params };

    scheduledShockRef.current = preset.scheduledShock ?? null;
    shockFiredRef.current = false;
    paramsRef.current = nextParams;
    setParams(nextParams);
    setActiveScenarioId(id);
    setWorkerError(null);

    // 让重置后的首帧立刻刷新 KPI，而不是继续显示上一剧本的读数。
    pendingUiFrameRef.current = null;
    lastUiSyncRef.current = 0;

    const client = clientRef.current;
    if (client) {
      client.reset(nextParams);
      client.start();
    }
    runningRef.current = true;
    setRunningState(true);
  }, []);

  const updateParam = useCallback(
    <K extends keyof SimulationParams>(
      key: K,
      value: SimulationParams[K],
    ): void => {
      let nextParams: SimulationParams = { ...paramsRef.current, [key]: value };

      // 拖动阀门滑块即视为退出无限模式，让限量额度立即在盘口生效。
      if (key === 'arbValve') {
        nextParams = { ...nextParams, arbInfinite: false };
      }

      paramsRef.current = nextParams;
      setParams(nextParams);

      const client = clientRef.current;
      if (!client) {
        return;
      }

      if (key === 'seed') {
        // 换种子必须重跑才能得到可复现的新轨迹；残影由用户显式清除。
        shockFiredRef.current = false;
        pendingUiFrameRef.current = null;
        lastUiSyncRef.current = 0;
        client.reset(nextParams);
        return;
      }

      if (key === 'arbValve') {
        client.updateParams({
          arbValve: value as SimulationParams['arbValve'],
          arbInfinite: false,
        });
        return;
      }

      client.updateParams({ [key]: value } as Partial<SimulationParams>);
    },
    [],
  );

  const setRunning = useCallback((next: boolean): void => {
    const client = clientRef.current;
    if (!client || runningRef.current === next) {
      return;
    }
    runningRef.current = next;
    setRunningState(next);
    if (next) {
      client.start();
    } else {
      client.pause();
    }
  }, []);

  const togglePlay = useCallback((): void => {
    setRunning(!runningRef.current);
  }, [setRunning]);

  const stepOnce = useCallback((): void => {
    const client = clientRef.current;
    if (!client) {
      return;
    }
    if (runningRef.current) {
      runningRef.current = false;
      setRunningState(false);
      client.pause();
    }
    client.stepOnce();
  }, []);

  /** 同种子重置；残影保留，便于单变量对照。 */
  const reset = useCallback((): void => {
    shockFiredRef.current = false;
    pendingUiFrameRef.current = null;
    lastUiSyncRef.current = 0;
    clientRef.current?.reset(paramsRef.current);
  }, []);

  const setSpeed = useCallback((next: SpeedMultiplier): void => {
    setSpeedState(next);
    clientRef.current?.setSpeed(next);
  }, []);

  const injectShock = useCallback((deltaTicks: number): void => {
    clientRef.current?.injectShock(deltaTicks);
  }, []);

  const captureGhost = useCallback((): void => {
    const frame = frameRef.current;
    if (!frame || frame.series.length === 0) {
      return;
    }
    const seed = Math.round(paramsRef.current.seed);
    setGhost({
      seed,
      label: `#${seed}`,
      points: frame.series.map((point) => ({
        tick: point.tickEnd,
        closeTick: point.closeTick,
      })),
    });
  }, []);

  const clearGhost = useCallback((): void => {
    setGhost(null);
  }, []);

  return {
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
  };
}
