declare module "@punchpress/vectorizer" {
  type Artwork = Parameters<
    import("@punchpress/engine").Editor["document"]["applyVectorization"]
  >[1];

  export type VectorizeOptions =
    import("@punchpress/desktop-ipc").DesktopVectorizeOptions;

  export interface Vectorization extends Artwork {
    sampledAt?: { width: number; height: number };
    anchors: number;
    contours: number;
    palette: string[];
    svg: string;
  }

  export function vectorize(
    pixels: {
      width: number;
      height: number;
      data: Uint8Array | Uint8ClampedArray;
    },
    options?: VectorizeOptions
  ): Vectorization;
  export function prepareTraceColors(source: Vectorization): {
    inks: string[];
    paint(edits: ReadonlyMap<string, string>): Vectorization;
  };
}
