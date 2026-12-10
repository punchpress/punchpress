export class RenderTargetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RenderTargetError";
  }
}

export class RenderLimitError extends Error {
  maxScale: number;

  constructor(message: string, maxScale: number) {
    super(message);
    this.name = "RenderLimitError";
    this.maxScale = maxScale;
  }
}
