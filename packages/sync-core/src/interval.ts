// Mirrors tldraw `sync-core/src/lib/interval.ts`.
export const interval = (cb: () => void, timeout: number) => {
  const id = setInterval(cb, timeout);
  return () => clearInterval(id);
};
