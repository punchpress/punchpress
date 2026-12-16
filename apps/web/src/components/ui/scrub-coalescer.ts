export interface ScrubCoalescer {
  cancel(): void;
  flush(): void;
  reset(initialValue: number): void;
  schedule(nextValue: number, emit: (value: number) => void): void;
}

export const createScrubCoalescer = (): ScrubCoalescer => {
  let frameId = 0;
  let lastEmittedValue: number | null = null;
  let pendingValue: number | null = null;
  let pendingEmit: ((value: number) => void) | null = null;

  const cancel = () => {
    if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }

    pendingValue = null;
    pendingEmit = null;
  };

  const flush = () => {
    if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }

    if (pendingValue === null || !pendingEmit) {
      return;
    }

    const nextValue = pendingValue;
    const emit = pendingEmit;
    pendingValue = null;
    pendingEmit = null;

    if (nextValue === lastEmittedValue) {
      return;
    }

    lastEmittedValue = nextValue;
    emit(nextValue);
  };

  return {
    cancel,
    flush,
    reset(initialValue) {
      cancel();
      lastEmittedValue = initialValue;
    },
    schedule(nextValue, emit) {
      if (nextValue === lastEmittedValue && pendingValue === null) {
        return;
      }

      pendingValue = nextValue;
      pendingEmit = emit;

      if (!frameId) {
        frameId = window.requestAnimationFrame(flush);
      }
    },
  };
};
