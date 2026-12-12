export const CANVAS_CURSOR_TOKENS = {
  textPathBendActive: "text-path-bend-active",
  textPathBend: "text-path-bend",
  textPathSlide: "text-path-slide",
  vectorPathBodyActive: "vector-path-body-active",
  vectorPathBody: "vector-path-body",
  vectorPathInsert: "vector-path-insert",
  vectorPathPointActive: "vector-path-point-active",
  vectorPathPoint: "vector-path-point",
} as const;

export interface CanvasCursorCompanion {
  kind: "label";
  offsetX?: number;
  offsetY?: number;
  text: string;
}

const getCanvasCursorCompanionOffset = (value: string | undefined) => {
  const parsedValue = Number(value);

  return Number.isFinite(parsedValue) ? parsedValue : undefined;
};

export const getTextPathHandleCursorToken = (role: string) => {
  if (role === "bend" || role === "amplitude" || role === "slant") {
    return CANVAS_CURSOR_TOKENS.textPathBend;
  }

  if (role === "position" || role === "cycles") {
    return CANVAS_CURSOR_TOKENS.textPathSlide;
  }

  return null;
};

export const getActiveTextPathHandleCursorToken = (role: string) => {
  if (role === "bend" || role === "amplitude" || role === "slant") {
    return CANVAS_CURSOR_TOKENS.textPathBendActive;
  }

  return getTextPathHandleCursorToken(role);
};

export const getVectorPathCursorToken = (mode: string | null | undefined) => {
  if (mode === "body") {
    return CANVAS_CURSOR_TOKENS.vectorPathBody;
  }

  if (mode === "insert") {
    return CANVAS_CURSOR_TOKENS.vectorPathInsert;
  }

  if (mode === "point") {
    return CANVAS_CURSOR_TOKENS.vectorPathPoint;
  }

  return null;
};

export const getActiveVectorPathCursorToken = (
  mode: string | null | undefined
) => {
  if (mode === "body") {
    return CANVAS_CURSOR_TOKENS.vectorPathBodyActive;
  }

  if (mode === "point") {
    return CANVAS_CURSOR_TOKENS.vectorPathPointActive;
  }

  return null;
};

const setCanvasCursorDataset = (
  element: HTMLElement | null | undefined,
  datasetKey: string,
  token: string | null | undefined
) => {
  if (!element) {
    return;
  }

  if (token) {
    element.dataset[datasetKey] = token;
    return;
  }

  delete element.dataset[datasetKey];
};

export const setCanvasCursorToken = (
  element: HTMLElement | null | undefined,
  token: string | null | undefined
) => {
  setCanvasCursorDataset(element, "canvasCursor", token);
};

export const setActiveCanvasCursorToken = (
  hostElement: HTMLElement | null | undefined,
  token: string | null | undefined
) => {
  setCanvasCursorDataset(hostElement, "activeCanvasCursor", token);
};

export const setActiveCanvasCursorCompanion = (
  hostElement: HTMLElement | null | undefined,
  companion: CanvasCursorCompanion | null | undefined
) => {
  if (!hostElement) {
    return;
  }

  if (!companion) {
    delete hostElement.dataset.activeCanvasCursorCompanionText;
    delete hostElement.dataset.activeCanvasCursorCompanionOffsetX;
    delete hostElement.dataset.activeCanvasCursorCompanionOffsetY;
    return;
  }

  hostElement.dataset.activeCanvasCursorCompanionText = companion.text;
  hostElement.dataset.activeCanvasCursorCompanionOffsetX = String(
    companion.offsetX ?? 0
  );
  hostElement.dataset.activeCanvasCursorCompanionOffsetY = String(
    companion.offsetY ?? 0
  );
};

export const getActiveCanvasCursorCompanion = (
  hostElement: HTMLElement | null | undefined
): CanvasCursorCompanion | null => {
  const text = hostElement?.dataset?.activeCanvasCursorCompanionText;

  if (!text) {
    return null;
  }

  return {
    kind: "label",
    offsetX: getCanvasCursorCompanionOffset(
      hostElement.dataset.activeCanvasCursorCompanionOffsetX
    ),
    offsetY: getCanvasCursorCompanionOffset(
      hostElement.dataset.activeCanvasCursorCompanionOffsetY
    ),
    text,
  };
};
