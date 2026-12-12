import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import {
  getScrubRatio,
  getScrubValueAtRatio,
  type ScrubScale,
} from "./scrub-scale";
import {
  getDragValuePerPixel,
  getKeyboardDelta,
  normalizeValue,
  resolveScrubValue,
  SCRUB_PERCENT_SPAN,
} from "./scrub-slider-math";

export interface ScrubDragState {
  dragMax: number;
  dragMin: number;
  dragValuePerPixel: number;
  overflowRecoveryValueSpan: number;
  pointerId: number;
  positionPerPixel: number;
  startValue: number;
  startX: number;
}

export const handleSliderKeyDown = ({
  disabled,
  event,
  isEditing,
  max,
  min,
  onStep,
  onValueChange,
  resolvedKeyboardStep,
  startEditing,
}: {
  disabled: boolean;
  event: ReactKeyboardEvent<HTMLDivElement>;
  isEditing: boolean;
  max: number;
  min: number;
  onStep: (deltaValue: number) => void;
  onValueChange: (value: number) => void;
  resolvedKeyboardStep: number;
  startEditing: () => void;
}) => {
  if (isEditing || disabled) {
    return;
  }

  if (event.key === "Enter") {
    event.preventDefault();
    event.stopPropagation();
    startEditing();
    return;
  }

  if (event.key === "Home" && Number.isFinite(min)) {
    event.preventDefault();
    event.stopPropagation();
    onValueChange(min);
    return;
  }

  if (event.key === "End" && Number.isFinite(max)) {
    event.preventDefault();
    event.stopPropagation();
    onValueChange(max);
    return;
  }

  const delta = getKeyboardDelta(
    event.key,
    resolvedKeyboardStep,
    event.shiftKey
  );

  if (delta === null) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  onStep(delta);
};

const beginScrubDrag = ({
  dragMax,
  dragMin,
  event,
  overflowRecoveryPixels,
  pixelsPerStep,
  setIsDragging,
  startValue,
  step,
}: {
  dragMax: number;
  dragMin: number;
  event: ReactPointerEvent<HTMLDivElement>;
  overflowRecoveryPixels: number;
  pixelsPerStep: number;
  setIsDragging: (value: boolean) => void;
  startValue: number;
  step: number;
}): ScrubDragState => {
  event.preventDefault();
  event.currentTarget.focus();
  event.currentTarget.setPointerCapture(event.pointerId);

  const trackWidth = event.currentTarget.getBoundingClientRect().width;
  const dragValuePerPixel = getDragValuePerPixel(
    dragMin,
    dragMax,
    step,
    pixelsPerStep,
    trackWidth
  );

  setIsDragging(true);

  return {
    dragMax,
    dragMin,
    dragValuePerPixel,
    overflowRecoveryValueSpan: overflowRecoveryPixels * dragValuePerPixel,
    pointerId: event.pointerId,
    positionPerPixel: 1 / Math.max((trackWidth * SCRUB_PERCENT_SPAN) / 100, 1),
    startValue,
    startX: event.clientX,
  };
};

const getScrubDragDeltaValue = ({
  dragState,
  event,
}: {
  dragState: ScrubDragState | null;
  event: ReactPointerEvent<HTMLDivElement>;
}) => {
  if (!dragState || dragState.pointerId !== event.pointerId) {
    return null;
  }

  const deltaX = event.clientX - dragState.startX;

  return {
    deltaValue: deltaX * dragState.dragValuePerPixel,
    dragState,
  };
};

export const handleScrubSliderPointerDown = ({
  disabled,
  dragMax,
  dragMin,
  event,
  isEditing,
  overflowRecoveryPixels,
  pixelsPerStep,
  setIsDragging,
  startValue,
  step,
}: {
  disabled: boolean;
  dragMax: number;
  dragMin: number;
  event: ReactPointerEvent<HTMLDivElement>;
  isEditing: boolean;
  overflowRecoveryPixels: number;
  pixelsPerStep: number;
  setIsDragging: (value: boolean) => void;
  startValue: number;
  step: number;
}) => {
  if (disabled || isEditing) {
    return null;
  }

  return beginScrubDrag({
    dragMax,
    dragMin,
    event,
    overflowRecoveryPixels,
    pixelsPerStep,
    setIsDragging,
    startValue,
    step,
  });
};

export const handleScrubSliderPointerMove = ({
  dragState,
  event,
  hardMax,
  hardMin,
  onValueChange,
  scale,
  step,
}: {
  dragState: ScrubDragState | null;
  event: ReactPointerEvent<HTMLDivElement>;
  hardMax: number;
  hardMin: number;
  onValueChange: (value: number) => void;
  scale: ScrubScale;
  step: number;
}) => {
  const dragUpdate = getScrubDragDeltaValue({
    dragState,
    event,
  });

  if (!dragUpdate) {
    return;
  }

  if (scale === "log") {
    const { dragMax, dragMin, positionPerPixel, startValue, startX } =
      dragUpdate.dragState;
    const ratio =
      getScrubRatio(startValue, dragMin, dragMax, scale) +
      (event.clientX - startX) * positionPerPixel;

    onValueChange(
      normalizeValue(
        getScrubValueAtRatio(ratio, dragMin, dragMax, scale),
        hardMin,
        hardMax,
        step
      )
    );
    return;
  }

  onValueChange(
    resolveScrubValue(
      dragUpdate.dragState.startValue,
      dragUpdate.deltaValue,
      dragUpdate.dragState.dragMin,
      dragUpdate.dragState.dragMax,
      hardMin,
      hardMax,
      step,
      dragUpdate.dragState.overflowRecoveryValueSpan
    )
  );
};

export const handleScrubSliderInputKeyDown = ({
  cancelEditing,
  commitDraftValue,
  event,
}: {
  cancelEditing: () => void;
  commitDraftValue: () => void;
  event: ReactKeyboardEvent<HTMLInputElement>;
}) => {
  if (event.key === "Enter") {
    event.preventDefault();
    commitDraftValue();
    return;
  }

  if (event.key !== "Escape") {
    return;
  }

  event.preventDefault();
  cancelEditing();
};

export const beginScrubSliderEditing = ({
  disabled,
  formatValue,
  setDraftValue,
  setIsEditing,
  value,
}: {
  disabled: boolean;
  formatValue: (value: number) => string;
  setDraftValue: (value: string) => void;
  setIsEditing: (value: boolean) => void;
  value: number;
}) => {
  if (disabled) {
    return;
  }

  setDraftValue(formatValue(value));
  setIsEditing(true);
};
