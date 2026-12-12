export const interval = (cb: () => void, timeout: number) => {
  const id = setInterval(cb, timeout);
  return () => clearInterval(id);
};
