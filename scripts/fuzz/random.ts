export class RandomSource {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next() {
    this.state = (this.state * 1_664_525 + 1_013_904_223) >>> 0;
    return this.state / 4_294_967_296;
  }

  bool(probability = 0.5) {
    return this.next() < probability;
  }

  int(min: number, max: number) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  pick<T>(values: readonly T[]) {
    if (values.length === 0) {
      throw new Error("Cannot pick from an empty list.");
    }

    return values[this.int(0, values.length - 1)];
  }

  point(min = -800, max = 8_000) {
    return {
      x: this.int(min, max),
      y: this.int(min, max),
    };
  }

  signed(min: number, max: number) {
    return this.bool() ? this.int(min, max) : -this.int(min, max);
  }
}
