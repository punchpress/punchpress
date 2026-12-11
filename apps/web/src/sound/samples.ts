export type Cue = "click" | "clack" | "ratchet";
export const sampleRate = 44_100;

// A tiny pitch scoop followed by a damped overtone gives each impact a
// tactile attack. The bend settles in the first few milliseconds.
export function renderCue(cue: Cue) {
  const samples = new Float32Array(
    Math.ceil(sampleRate * (cue === "ratchet" ? 0.045 : 0.15))
  );
  let seed = 41;
  function impact(
    delay: number,
    frequency: number,
    decay: number,
    gain: number,
    bend: number,
    noiseLevel: number
  ) {
    let last = 0;
    const offset = Math.round(delay * sampleRate);
    for (let i = offset; i < samples.length; i++) {
      const t = (i - offset) / sampleRate;
      seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;
      const noise = seed / 2_147_483_648 - 1;
      const phase =
        2 *
        Math.PI *
        frequency *
        (t + bend * 0.006 * (1 - Math.exp(-t / 0.006)));
      const body =
        Math.sin(phase) + 0.32 * Math.sin(phase * 2.17) * Math.exp(-t * 140);
      const strike = (noise - last) * Math.exp(-t * 900);
      last = noise;
      samples[i] +=
        gain *
        Math.min(1, t * 3400) *
        (body * Math.exp(-t / decay) + noiseLevel * strike);
    }
  }
  if (cue === "click") {
    impact(0, 620, 0.011, 0.23, 0.32, 0.48);
    impact(0.007, 935, 0.012, 0.06, -0.16, 0.12);
  } else if (cue === "clack") {
    impact(0, 830, 0.006, 0.15, 0.14, 0.66);
    impact(0.014, 370, 0.015, 0.25, 0.28, 0.42);
  } else {
    impact(0, 1060, 0.004, 0.1, 0.19, 0.62);
    impact(0.004, 710, 0.005, 0.07, -0.12, 0.15);
  }
  return samples;
}
