const active = new Set<() => void>();

export const onCanvasInterruption = (cancel: () => void) => {
  active.add(cancel);
  window.addEventListener("blur", cancel);
  return () => {
    active.delete(cancel);
    window.removeEventListener("blur", cancel);
  };
};

export const interruptCanvasGestures = () => {
  for (const cancel of [...active]) cancel();
};
