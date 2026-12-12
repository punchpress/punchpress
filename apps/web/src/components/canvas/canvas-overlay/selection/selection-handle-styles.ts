export const ROTATION_ZONE_SIZE = 56;
export const CORNERS = ["nw", "ne", "sw", "se"] as const;

export const handlePositionStyle = {
  ne: { right: 0, top: 0 },
  nw: { left: 0, top: 0 },
  se: { bottom: 0, right: 0 },
  sw: { bottom: 0, left: 0 },
};

export const handleTransformStyle = {
  ne: "translate(50%, -50%)",
  nw: "translate(-50%, -50%)",
  se: "translate(50%, 50%)",
  sw: "translate(-50%, 50%)",
};

export const rotationZoneStyle = {
  ne: { right: -56, top: -56 },
  nw: { left: -56, top: -56 },
  se: { bottom: -56, right: -56 },
  sw: { bottom: -56, left: -56 },
};

export const resizeCursorClassName = {
  ne: "canvas-cursor-scale",
  nw: "canvas-cursor-scale",
  se: "canvas-cursor-scale",
  sw: "canvas-cursor-scale",
};
