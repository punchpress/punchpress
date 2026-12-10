// Mirrors tldraw `utils/src/lib/throttle.ts` (`FpsScheduler`, `throttle`).
// Timers replace requestAnimationFrame: server-side peers have no frames.

export interface Throttled {
  cancel: () => void;
  (): void;
}

export class FpsScheduler {
  private lastFlushTime = Number.NEGATIVE_INFINITY;
  private queue: (() => void)[] = [];
  private targetTimePerFrame: number;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(targetFps: number) {
    this.targetTimePerFrame = getTargetTimePerFrame(targetFps);
  }

  updateTargetFps(targetFps: number) {
    const next = getTargetTimePerFrame(targetFps);

    if (next !== this.targetTimePerFrame) {
      this.targetTimePerFrame = next;
      this.lastFlushTime = Number.NEGATIVE_INFINITY;
    }
  }

  fpsThrottle(fn: () => void): Throttled {
    const throttled = () => {
      if (!this.queue.includes(fn)) {
        this.queue.push(fn);
      }

      this.tick();
    };
    throttled.cancel = () => {
      this.queue = this.queue.filter((queued) => queued !== fn);

      if (this.queue.length === 0 && this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
    };
    return throttled;
  }

  private tick() {
    if (this.timer) {
      return;
    }

    const wait = Math.max(
      0,
      this.lastFlushTime + this.targetTimePerFrame - Date.now()
    );
    this.timer = setTimeout(() => {
      this.timer = null;
      this.lastFlushTime = Date.now();
      const queue = this.queue;
      this.queue = [];

      for (const fn of queue) {
        fn();
      }
    }, wait);
  }
}

// lodash `throttle` with its defaults: leading and trailing calls.
export const throttle = (fn: () => void, wait: number): Throttled => {
  let lastCall = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const invoke = () => {
    lastCall = Date.now();
    fn();
  };
  const throttled = () => {
    const remaining = lastCall + wait - Date.now();

    if (remaining <= 0 && !timer) {
      invoke();
      return;
    }

    timer ??= setTimeout(
      () => {
        timer = null;
        invoke();
      },
      Math.max(0, remaining)
    );
  };
  throttled.cancel = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
  return throttled;
};

// Browsers aim slightly under the frame budget so frames are not skipped.
const getTargetTimePerFrame = (targetFps: number) =>
  Math.floor(1000 / targetFps) * 0.9;
