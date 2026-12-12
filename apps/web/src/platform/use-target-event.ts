import { useEffect, useEffectEvent } from "react";

export function useTargetEvent<K extends keyof WindowEventMap>(
  target: Window | null | undefined,
  type: K,
  listener: (event: WindowEventMap[K]) => void,
  options?: AddEventListenerOptions | boolean
): void;
export function useTargetEvent<K extends keyof DocumentEventMap>(
  target: Document | null | undefined,
  type: K,
  listener: (event: DocumentEventMap[K]) => void,
  options?: AddEventListenerOptions | boolean
): void;
export function useTargetEvent<K extends keyof HTMLElementEventMap>(
  target: HTMLElement | null | undefined,
  type: K,
  listener: (event: HTMLElementEventMap[K]) => void,
  options?: AddEventListenerOptions | boolean
): void;
export function useTargetEvent(
  target: EventTarget | null | undefined,
  type: string,
  listener: (event: Event) => void,
  options?: AddEventListenerOptions | boolean
): void {
  const onEvent = useEffectEvent(listener);

  useEffect(() => {
    if (!target) {
      return;
    }

    target.addEventListener(type, onEvent, options);
    return () => target.removeEventListener(type, onEvent, options);
  }, [options, target, type]);
}
