export interface PaperPointLike {
  x: number;
  y: number;
  add(other: PaperPointLike): PaperPointLike;
  subtract(other: PaperPointLike): PaperPointLike;
}

export interface PaperMatrixLike {
  transform(point: PaperPointLike): PaperPointLike;
}

export interface PaperSegmentLike {
  handleIn: PaperPointLike;
  handleOut: PaperPointLike;
  point: PaperPointLike;
  isSmooth(): boolean;
}

export interface PaperRectLike {
  bottom: number;
  center: PaperPointLike;
  height: number;
  left: number;
  right: number;
  top: number;
  width: number;
}

export interface PaperPathLike {
  bounds: PaperRectLike;
  children: PaperPathLike[];
  className: string;
  closed: boolean;
  fillRule: string;
  globalMatrix: PaperMatrixLike;
  pathData?: string;
  segments: PaperSegmentLike[];
  addTo(target: unknown): unknown;
  clone(): PaperPathLike;
  exclude(other: PaperPathLike): PaperPathLike;
  getPathData(): string;
  intersect(other: PaperPathLike): PaperPathLike;
  rotate(angle: number, center: unknown): void;
  scale(scaleX: number, scaleY: number, center: unknown): void;
  subtract(other: PaperPathLike): PaperPathLike;
  translate(point: unknown): void;
  unite(other: PaperPathLike): PaperPathLike;
}

export interface PaperScopeLike {
  CompoundPath: new () => PaperPathLike;
  Group: new () => PaperPathLike;
  Path: new (options?: unknown) => PaperPathLike;
  PathItem: {
    create(pathData: string): PaperPathLike | null;
  };
  Point: new (x: number, y: number) => PaperPointLike;
  Segment: new (
    point: PaperPointLike,
    handleIn?: PaperPointLike,
    handleOut?: PaperPointLike
  ) => PaperSegmentLike;
}
