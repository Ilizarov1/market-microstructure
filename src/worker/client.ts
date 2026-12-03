import type { SimulationParams } from '../types/simulation';
import type {
  RenderFrame,
  SpeedMultiplier,
  WorkerCommand,
  WorkerResponse,
} from '../types/worker';

/**
 * 主线程侧的强类型 Worker 客户端。
 *
 * 仅负责消息编排，不接触 React 或 Canvas；帧回调由调用方以 ref 方式消费。
 */
export class SimWorkerClient {
  private readonly worker: Worker;
  private readonly onFrame: (frame: RenderFrame) => void;
  private readonly onError?: (message: string) => void;
  private disposed = false;

  constructor(
    onFrame: (frame: RenderFrame) => void,
    onError?: (message: string) => void,
  ) {
    this.onFrame = onFrame;
    this.onError = onError;
    this.worker = new Worker(new URL('./sim.worker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>): void => {
      const message = event.data;
      if (message.type === 'FRAME') {
        this.onFrame(message.frame);
        return;
      }
      this.onError?.(message.message);
    };
  }

  init(params: SimulationParams, maxHistory?: number): void {
    this.post({
      type: 'INIT',
      params,
      ...(maxHistory === undefined ? {} : { maxHistory }),
    });
  }

  start(): void {
    this.post({ type: 'START' });
  }

  pause(): void {
    this.post({ type: 'PAUSE' });
  }

  reset(params?: Partial<SimulationParams>): void {
    this.post(params === undefined ? { type: 'RESET' } : { type: 'RESET', params });
  }

  updateParams(params: Partial<SimulationParams>): void {
    this.post({ type: 'UPDATE_PARAMS', params });
  }

  setSpeed(speedMultiplier: SpeedMultiplier): void {
    this.post({ type: 'SET_SPEED', speedMultiplier });
  }

  injectShock(deltaTicks: number): void {
    this.post({ type: 'INJECT_SHOCK', deltaTicks });
  }

  stepOnce(): void {
    this.post({ type: 'STEP_ONCE' });
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.worker.onmessage = null;
    this.worker.terminate();
  }

  private post(command: WorkerCommand): void {
    if (this.disposed) {
      return;
    }
    this.worker.postMessage(command);
  }
}
