// Measure from the last audible tooth. Skipped high-frequency events still
// contribute their travel, without leaving clicks queued after a drag ends.
export function createRatchet() {
  let lastTime = Number.NEGATIVE_INFINITY;
  let lastX = 0;
  let direction = 0;
  let speed = 0;
  let tooth = 0;
  function reset() {
    direction = 0;
    speed = 0;
    tooth = 0;
  }
  function step(delta: number, x: number, now: number) {
    if (!delta) {
      return null;
    }
    const elapsed = now - lastTime;
    const nextDirection = Math.sign(delta);
    const reversal = direction !== nextDirection;
    if (!reversal && elapsed < 21) {
      return null;
    }
    if (reversal || elapsed > 180) {
      speed = 0;
    } else {
      const pixelsPerSecond = (Math.abs(x - lastX) * 1000) / elapsed;
      // Smooth hand jitter over ~28ms and soften the top end of fast flicks.
      const target = pixelsPerSecond / (pixelsPerSecond + 470);
      speed += (target - speed) * (1 - Math.exp(-elapsed / 28));
    }
    direction = nextDirection;
    lastX = x;
    lastTime = now;
    tooth += 1;
    const semitones =
      -2.5 + 8.5 * speed + direction * 0.27 + (tooth % 2 ? 0.1 : -0.1);
    return {
      rate: 2 ** (semitones / 12),
      level: reversal ? 1 : Math.min(1, 0.36 + elapsed / 150),
    };
  }
  return { reset, step };
}
