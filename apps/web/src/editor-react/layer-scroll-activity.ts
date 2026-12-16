const SCROLL_SETTLE_MS = 80;

let scrolling = false;
let settleTimer: number | null = null;
const listeners = new Set<(active: boolean) => void>();

const setScrolling = (next: boolean) => {
  if (scrolling === next) {
    return;
  }

  scrolling = next;

  for (const listener of listeners) {
    listener(next);
  }
};

export const isLayerListScrolling = () => scrolling;

export const notifyLayerListScroll = () => {
  setScrolling(true);

  if (settleTimer !== null) {
    window.clearTimeout(settleTimer);
  }

  settleTimer = window.setTimeout(() => {
    settleTimer = null;
    setScrolling(false);
  }, SCROLL_SETTLE_MS);
};

export const subscribeLayerListScroll = (
  listener: (active: boolean) => void
) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};
