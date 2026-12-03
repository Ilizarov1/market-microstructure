import { Simulation } from '../engine';
import type { TickResult } from '../types/simulation';
import type {
  RenderFrame,
  SpeedMultiplier,
  WorkerCommand,
  WorkerResponse,
} from '../types/worker';
import { ConflationRingBuffer } from './conflation';

interface WorkerScope {
  onmessage: ((event: MessageEvent<WorkerCommand>) => void) | null;
  postMessage(message: WorkerResponse): void;
}

const scope = self as unknown as WorkerScope;

const FRAME_INTERVAL_MS = 16;
const MAX_STEPS_PER_FRAME = 60;

let sim: Simulation | null = null;
let buffer = new ConflationRingBuffer();
let running = false;
let speedMultiplier: SpeedMultiplier = 1;
let timerId: ReturnType<typeof setInterval> | null = null;
let tickAccumulator = 0;
let lastTickTime = 0;
let lastResult: TickResult | null = null;

function postFrame(result: TickResult): void {
  const frame: RenderFrame = buffer.buildFrame(result, running, speedMultiplier);
  scope.postMessage({ type: 'FRAME', frame });
}

function postError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  scope.postMessage({ type: 'ERROR', message });
}

function currentResult(): TickResult {
  if (sim === null) {
    throw new Error('Simulation not initialized');
  }
  const metrics = sim.getMetrics();
  const book = sim.getBookSnapshot();
  if (lastResult !== null) {
    return { ...lastResult, metrics, book };
  }
  return { tick: metrics.tick, metrics, book, trades: [], events: [] };
}

function startTimer(): void {
  if (timerId !== null) {
    return;
  }
  lastTickTime = performance.now();
  tickAccumulator = 0;
  timerId = setInterval(tickLoop, FRAME_INTERVAL_MS);
}

function stopTimer(): void {
  if (timerId === null) {
    return;
  }
  clearInterval(timerId);
  timerId = null;
}

function tickLoop(): void {
  if (!running || sim === null) {
    return;
  }
  try {
    const now = performance.now();
    const dtSeconds =
      lastTickTime === 0
        ? FRAME_INTERVAL_MS / 1000
        : Math.min(0.25, (now - lastTickTime) / 1000);
    lastTickTime = now;

    tickAccumulator += dtSeconds * sim.getParams().ticksPerSecond * speedMultiplier;
    const steps = Math.min(Math.floor(tickAccumulator), MAX_STEPS_PER_FRAME);
    tickAccumulator -= steps;
    // 切后台标签页回切时防止积压雪崩：余量同样限制在单帧上限内。
    if (tickAccumulator > MAX_STEPS_PER_FRAME) {
      tickAccumulator = MAX_STEPS_PER_FRAME;
    }
    if (steps <= 0) {
      return;
    }

    const batch: TickResult[] = [];
    for (let i = 0; i < steps; i += 1) {
      batch.push(sim.step());
    }
    buffer.pushBatch(batch);

    const latest = batch[batch.length - 1];
    lastResult = latest;
    postFrame(latest);
  } catch (error) {
    postError(error);
  }
}

function handleCommand(command: WorkerCommand): void {
  switch (command.type) {
    case 'INIT': {
      buffer = new ConflationRingBuffer(
        typeof command.maxHistory === 'number' ? command.maxHistory : 240,
      );
      sim = new Simulation(command.params);
      const initial = sim.reset();
      buffer.pushBatch([initial]);
      lastResult = initial;
      running = false;
      stopTimer();
      postFrame(initial);
      break;
    }
    case 'START': {
      if (sim === null) {
        throw new Error('Simulation not initialized');
      }
      running = true;
      startTimer();
      postFrame(currentResult());
      break;
    }
    case 'PAUSE': {
      running = false;
      stopTimer();
      postFrame(currentResult());
      break;
    }
    case 'RESET': {
      if (sim === null) {
        sim = new Simulation(command.params);
      }
      buffer.clear();
      const result = sim.reset(command.params ?? {});
      buffer.pushBatch([result]);
      lastResult = result;
      postFrame(result);
      break;
    }
    case 'UPDATE_PARAMS': {
      if (sim === null) {
        throw new Error('Simulation not initialized');
      }
      sim.updateParams(command.params);
      const result = currentResult();
      lastResult = result;
      postFrame(result);
      break;
    }
    case 'SET_SPEED': {
      speedMultiplier = command.speedMultiplier;
      postFrame(currentResult());
      break;
    }
    case 'INJECT_SHOCK': {
      if (sim === null) {
        throw new Error('Simulation not initialized');
      }
      // 跳变后的 VALUE_SHOCK 事件会被引擎排入下一 tick 结果，这里先刷新指标立即回帧。
      sim.injectShock(command.deltaTicks);
      const result = currentResult();
      lastResult = result;
      postFrame(result);
      break;
    }
    case 'STEP_ONCE': {
      if (sim === null) {
        throw new Error('Simulation not initialized');
      }
      const result = sim.step();
      buffer.pushBatch([result]);
      lastResult = result;
      postFrame(result);
      break;
    }
    default: {
      throw new Error(`Unknown worker command: ${String((command as { type?: unknown }).type)}`);
    }
  }
}

scope.onmessage = (event: MessageEvent<WorkerCommand>): void => {
  try {
    handleCommand(event.data);
  } catch (error) {
    postError(error);
  }
};
