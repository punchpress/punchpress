// Panel ranges for brush settings. `scale` converts stored unit values
// (0–1) into the percentages the panel shows.
export interface BrushScrubField {
  format: (value: number) => string;
  key: string;
  label: string;
  range: { max: number; min: number };
  scale?: number;
}

const formatPercent = (value: number) => `${Math.round(value)}%`;
const formatAngle = (value: number) => `${Math.round(value)}°`;

const PERCENT_RANGE = { max: 100, min: 0 };

const percentField = (key: string, label: string, range = PERCENT_RANGE) => ({
  format: formatPercent,
  key,
  label,
  range,
  scale: 100,
});

export const BRUSH_CORE_PERCENT_FIELDS: BrushScrubField[] = [
  percentField("opacity", "Opacity"),
  percentField("flow", "Flow"),
  percentField("hardness", "Hardness"),
];

export const BRUSH_DYNAMICS_FIELDS: BrushScrubField[] = [
  percentField("spacing", "Spacing", { max: 200, min: 0 }),
  {
    format: formatAngle,
    key: "angle",
    label: "Angle",
    range: { max: 180, min: -180 },
  },
  percentField("roundness", "Roundness", { max: 100, min: 1 }),
  percentField("smoothing", "Smoothing"),
  percentField("scatter", "Scatter"),
  percentField("sizeJitter", "Size jitter"),
  percentField("angleJitter", "Angle jitter"),
];
