import type { PerformanceFlameSpan } from "../../performance/performance-controller";

const BAR_COLORS = [
  { background: "var(--chart-1)", foreground: "white" },
  { background: "var(--chart-2)", foreground: "white" },
  { background: "var(--chart-3)", foreground: "white" },
  { background: "var(--chart-4)", foreground: "var(--foreground)" },
  { background: "var(--chart-5)", foreground: "var(--foreground)" },
  { background: "var(--canvas-selected)", foreground: "white" },
  { background: "var(--info)", foreground: "white" },
  { background: "var(--success)", foreground: "white" },
  { background: "var(--warning)", foreground: "var(--foreground)" },
  { background: "var(--destructive)", foreground: "white" },
];

const MAX_RENDERED_SPANS = 900;
export const ROW_HEIGHT = 26;
export const ROW_GAP = 4;
export const CHART_PADDING_Y = 0;
const MIN_UNMEASURED_MS = 0.05;

export interface FlameChartSpan {
  color?: string;
  depth: number;
  durationMs: number;
  endMs: number;
  label: string;
  startMs: number;
  textColor?: string;
}

const getLabelHash = (label: string) => {
  let hash = 0;

  for (let index = 0; index < label.length; index += 1) {
    hash = (hash * 31 + label.charCodeAt(index)) % 1_000_003;
  }

  return Math.abs(hash);
};

export const getSpanColor = (label: string) => {
  return BAR_COLORS[getLabelHash(label) % BAR_COLORS.length].background;
};

export const getSpanTextColor = (label: string) => {
  return BAR_COLORS[getLabelHash(label) % BAR_COLORS.length].foreground;
};

export const formatFlameMs = (value: number) =>
  `${value.toFixed(value < 10 ? 2 : 1)}ms`;

const getFrameGroups = (spans: PerformanceFlameSpan[]) => {
  const frames = new Map<string, PerformanceFlameSpan[]>();

  for (const span of spans.filter((span) => span.frameId !== undefined)) {
    const frameId = String(span.frameId);
    const frame = frames.get(frameId);

    if (frame) {
      frame.push(span);
    } else {
      frames.set(frameId, [span]);
    }
  }

  if (frames.size > 0) {
    return [...frames.values()];
  }

  const fallbackFrames: PerformanceFlameSpan[][] = [];
  const orderedSpans = [...spans].sort(
    (left, right) => left.startMs - right.startMs || left.depth - right.depth
  );

  for (const span of orderedSpans) {
    const lastFrame = fallbackFrames.at(-1);
    const lastSpan = lastFrame?.at(-1);

    if (!(lastFrame && lastSpan) || span.startMs - lastSpan.endMs > 4) {
      fallbackFrames.push([span]);
    } else {
      lastFrame.push(span);
    }
  }

  return fallbackFrames;
};

const getRepresentativeFrameSpans = (spans: PerformanceFlameSpan[]) => {
  const frameGroups = getFrameGroups(spans);
  let representativeFrame: FlameChartSpan[] = [];
  let representativeMeasuredMs = 0;

  for (const frameSpans of frameGroups) {
    if (frameSpans.length === 0) {
      continue;
    }

    const frameStartMs = Math.min(...frameSpans.map((span) => span.startMs));
    const frame = frameSpans.map((span) => {
      const durationMs = span.durationMs;

      return {
        depth: span.depth,
        durationMs,
        endMs: span.startMs - frameStartMs + durationMs,
        label: span.label,
        startMs: span.startMs - frameStartMs,
      };
    });
    const measuredMs = frame
      .filter((span) => span.depth === 0)
      .reduce((sum, span) => sum + span.durationMs, 0);

    if (measuredMs > representativeMeasuredMs) {
      representativeFrame = frame;
      representativeMeasuredMs = measuredMs;
    }
  }

  const orderedSpans = representativeFrame.sort(
    (left, right) =>
      left.startMs - right.startMs ||
      left.depth - right.depth ||
      right.durationMs - left.durationMs
  );

  if (orderedSpans.length <= MAX_RENDERED_SPANS) {
    return orderedSpans;
  }

  return orderedSpans
    .sort((left, right) => right.durationMs - left.durationMs)
    .slice(0, MAX_RENDERED_SPANS)
    .sort(
      (left, right) => left.startMs - right.startMs || left.depth - right.depth
    );
};

const compactMeasuredWork = (spans: FlameChartSpan[]) => {
  if (spans.length === 0) {
    return [];
  }

  let currentEndMs = 0;
  let removedGapMs = 0;

  return [...spans]
    .sort(
      (left, right) => left.startMs - right.startMs || left.depth - right.depth
    )
    .map((span) => {
      const gapMs = Math.max(0, span.startMs - currentEndMs);
      removedGapMs += gapMs;
      currentEndMs = Math.max(currentEndMs, span.endMs);

      return {
        ...span,
        endMs: span.endMs - removedGapMs,
        startMs: span.startMs - removedGapMs,
      };
    });
};

const addFrameContext = (
  spans: FlameChartSpan[],
  frameDurationMs: number | null | undefined
) => {
  const compactedSpans = compactMeasuredWork(spans);

  if (compactedSpans.length === 0) {
    return [];
  }

  const measuredDurationMs = Math.max(
    ...compactedSpans.map((span) => span.endMs)
  );
  const visibleDurationMs = Math.max(
    measuredDurationMs,
    frameDurationMs ?? measuredDurationMs
  );
  const unattributedDurationMs = visibleDurationMs - measuredDurationMs;
  const unattributedSpan =
    unattributedDurationMs > MIN_UNMEASURED_MS
      ? [
          {
            color:
              "color-mix(in srgb, var(--muted-foreground) 14%, transparent)",
            depth: 1,
            durationMs: unattributedDurationMs,
            endMs: visibleDurationMs,
            label: "Unattributed Time",
            startMs: measuredDurationMs,
            textColor: "var(--muted-foreground)",
          },
        ]
      : [];
  const punchpressMeasuredSpan =
    measuredDurationMs > MIN_UNMEASURED_MS
      ? [
          {
            color: "color-mix(in srgb, var(--success) 22%, transparent)",
            depth: 1,
            durationMs: measuredDurationMs,
            endMs: measuredDurationMs,
            label: "Measured PunchPress Work",
            startMs: 0,
            textColor: "var(--foreground)",
          },
        ]
      : [];

  return [
    {
      color: "color-mix(in srgb, var(--muted-foreground) 22%, transparent)",
      depth: 0,
      durationMs: visibleDurationMs,
      endMs: visibleDurationMs,
      label: "frame",
      startMs: 0,
      textColor: "var(--foreground)",
    },
    ...punchpressMeasuredSpan,
    ...compactedSpans.map((span) => ({
      ...span,
      depth: span.depth + 2,
    })),
    ...unattributedSpan,
  ];
};

const getVisibleSpans = (
  spans: PerformanceFlameSpan[],
  frameDurationMs: number | null | undefined
) => {
  const representativeSpans = addFrameContext(
    getRepresentativeFrameSpans(spans),
    frameDurationMs
  );

  if (representativeSpans.length <= MAX_RENDERED_SPANS) {
    return representativeSpans;
  }

  return [...representativeSpans]
    .sort((left, right) => right.durationMs - left.durationMs)
    .slice(0, MAX_RENDERED_SPANS)
    .sort(
      (left, right) => left.startMs - right.startMs || left.depth - right.depth
    );
};

export const getFlameModel = (
  spans: PerformanceFlameSpan[],
  frameDurationMs: number | null | undefined
) => {
  const visibleSpans = getVisibleSpans(spans, frameDurationMs);
  const startMs = 0;
  const endMs = Math.max(...visibleSpans.map((span) => span.endMs));
  const durationMs = Math.max(0.1, endMs);
  const maxDepth = Math.max(0, ...visibleSpans.map((span) => span.depth));

  return {
    durationMs,
    maxDepth,
    startMs,
    visibleSpans,
  };
};
