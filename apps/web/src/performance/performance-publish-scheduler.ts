import { getPerfNow } from "./performance-metrics";

const LIVE_HUD_PUBLISH_INTERVAL_MS = 1000;
const LIVE_STATE_PUBLISH_INTERVAL_MS = 1000;

export class PerformancePublishScheduler {
  hudPublishTimeoutId = 0;
  statePublishTimeoutId = 0;
  runningBenchmarkStartedAtMs = 0;
  runningBenchmarkTimerId = 0;

  clearHudPublish = () => {
    if (typeof window !== "undefined" && this.hudPublishTimeoutId) {
      window.clearTimeout(this.hudPublishTimeoutId);
      this.hudPublishTimeoutId = 0;
    }
  };

  clearStatePublish = () => {
    if (typeof window !== "undefined" && this.statePublishTimeoutId) {
      window.clearTimeout(this.statePublishTimeoutId);
      this.statePublishTimeoutId = 0;
    }
  };

  scheduleHudPublish = (
    hudOpen: boolean,
    onFlush: () => void,
    { immediate = false } = {}
  ) => {
    if (typeof window === "undefined" || !hudOpen) {
      return;
    }

    if (immediate) {
      this.clearHudPublish();
    }

    if (this.hudPublishTimeoutId) {
      return;
    }

    this.hudPublishTimeoutId = window.setTimeout(
      () => {
        this.hudPublishTimeoutId = 0;
        onFlush();
      },
      immediate ? 0 : LIVE_HUD_PUBLISH_INTERVAL_MS
    );
  };

  scheduleStatePublish = (onFlush: () => void) => {
    if (typeof window === "undefined" || this.statePublishTimeoutId) {
      return;
    }

    this.statePublishTimeoutId = window.setTimeout(() => {
      this.statePublishTimeoutId = 0;
      onFlush();
    }, LIVE_STATE_PUBLISH_INTERVAL_MS);
  };

  startBenchmarkTimer = (onTick: (elapsedMs: number) => void) => {
    if (typeof window === "undefined") {
      return;
    }

    this.runningBenchmarkStartedAtMs = getPerfNow();
    this.runningBenchmarkTimerId = window.setInterval(() => {
      onTick(Math.max(0, getPerfNow() - this.runningBenchmarkStartedAtMs));
    }, 250);
  };

  stopBenchmarkTimer = () => {
    if (!(typeof window !== "undefined" && this.runningBenchmarkTimerId)) {
      this.runningBenchmarkStartedAtMs = 0;
      return;
    }

    window.clearInterval(this.runningBenchmarkTimerId);
    this.runningBenchmarkTimerId = 0;
    this.runningBenchmarkStartedAtMs = 0;
  };

  clearAll = () => {
    this.clearHudPublish();
    this.clearStatePublish();
    this.stopBenchmarkTimer();
  };
}

export const waitForAnimationFrame = () => {
  if (typeof window === "undefined") {
    return Promise.resolve(getPerfNow());
  }

  return new Promise<number>((resolve) => {
    window.requestAnimationFrame(resolve);
  });
};

export const waitForAnimationFrames = async (count = 1) => {
  for (let index = 0; index < count; index += 1) {
    await waitForAnimationFrame();
  }
};
