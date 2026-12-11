import { useState, useSyncExternalStore } from "react";
import { createRatchet } from "./ratchet";
import { type Cue, renderCue, sampleRate } from "./samples";

const key = "punchpress.interfaceVolume";
const listeners = new Set<() => void>();
function readVolume() {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  } catch {
    return 0;
  }
}
let volume = readVolume();
function updateVolume(value: number) {
  volume = value;
  for (const listener of listeners) {
    listener();
  }
}
export function setVolume(value: number) {
  updateVolume(value);
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* Session-only preference when storage is unavailable. */
  }
}
function syncVolume(event: StorageEvent) {
  if (event.key === key || event.key === null) {
    updateVolume(readVolume());
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", syncVolume);
  import.meta.hot?.dispose(() =>
    window.removeEventListener("storage", syncVolume)
  );
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function useVolume() {
  return useSyncExternalStore(
    subscribe,
    () => volume,
    () => 0
  );
}

let context: AudioContext | undefined;
const buffers = new Map<Cue, AudioBuffer>();
function play(cue: Cue, level: number, rate = 1) {
  if (!level || typeof AudioContext === "undefined") {
    return;
  }
  try {
    context ??= new AudioContext({ latencyHint: "interactive" });
    if (context.state === "suspended") {
      context.resume().catch(() => undefined);
    }
    let buffer = buffers.get(cue);
    if (!buffer) {
      const data = renderCue(cue);
      buffer = context.createBuffer(1, data.length, sampleRate);
      buffer.copyToChannel(data, 0);
      buffers.set(cue, buffer);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const gain = context.createGain();
    gain.gain.value = level / 100;
    source.connect(gain).connect(context.destination);
    source.start();
  } catch {
    /* Audio output is optional. Never interrupt an editing action. */
  }
}
// Small intervals keep repeated actions distinct without a random pitch jump.
const intervals = {
  click: [0, 0.55, -0.35, 0.8, 0.15],
  clack: [0, -0.6, 0.4, -0.25],
  ratchet: [-1.8, 0, 1.7, 3.4, 1.2],
};
const voices = { click: 0, clack: 0, ratchet: 0 };
function trigger(cue: Cue, level: number) {
  if (!level) {
    return;
  }
  const notes = intervals[cue];
  const index = voices[cue];
  voices[cue] = (index + 1) % notes.length;
  play(cue, level, 2 ** (notes[index] / 12));
}
export const audition = (cue: Cue) => trigger(cue, volume || 35);
export const feedback = (cue: Cue) => trigger(cue, volume);

export function useRatchet() {
  const [ratchet] = useState(createRatchet);
  return {
    reset: ratchet.reset,
    move(delta: number, position: number | Event) {
      if (!(volume && delta)) {
        return;
      }
      const x = typeof position === "number" ? position : pointerX(position);
      const tick = ratchet.step(delta, x, performance.now());
      if (tick) {
        play("ratchet", volume * tick.level, tick.rate);
      }
    },
  };
}
function pointerX(event: Event) {
  if (event instanceof MouseEvent) {
    return event.clientX;
  }
  if (typeof TouchEvent !== "undefined" && event instanceof TouchEvent) {
    return event.touches[0]?.clientX ?? 0;
  }
  return 0;
}
