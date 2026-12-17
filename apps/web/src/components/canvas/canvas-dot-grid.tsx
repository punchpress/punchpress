import { memo, useId } from "react";
import { useEditorViewportValue } from "../../editor-react/use-editor-viewport-value";
import {
  DOT_GRID_STEPS,
  getCanvasDotGridBucketProgress,
  getCanvasDotGridPatternOffset,
  getCanvasDotGridStepIndex,
  getCanvasDotGridStepOpacity,
} from "./canvas-dot-grid-math";

interface CanvasDotGridProps {
  originX: number;
  originY: number;
  stageMargin: number;
}

const CanvasDotGridComponent = ({
  originX,
  originY,
  stageMargin,
}: CanvasDotGridProps) => {
  const id = useId().replace(/:/g, "_");
  const zoom = useEditorViewportValue((editor) => editor.viewport.zoom);

  const activeStepIndex = getCanvasDotGridStepIndex(zoom);
  const activeProgress = getCanvasDotGridBucketProgress(zoom, activeStepIndex);
  const dotRadius =
    Math.max(0.98, 1.18 - activeStepIndex * 0.035 - activeProgress * 0.14) /
    Math.max(zoom, 0.001);

  const allVisibleSteps = DOT_GRID_STEPS.flatMap(({ step }, index) => {
    const opacity = getCanvasDotGridStepOpacity(zoom, index);
    return step > 0 && opacity > 0 ? [{ opacity, step }] : [];
  });
  let firstNeededIndex = 0;
  for (let index = allVisibleSteps.length - 1; index >= 0; index -= 1) {
    if (allVisibleSteps[index].opacity >= 1) {
      firstNeededIndex = index;
      break;
    }
  }
  const visibleSteps = allVisibleSteps.slice(firstNeededIndex);

  return (
    <svg
      aria-hidden="true"
      className="canvas-dot-grid pointer-events-none absolute"
      style={{
        height: `calc(100% + ${stageMargin * 2}px)`,
        left: `-${stageMargin}px`,
        top: `-${stageMargin}px`,
        width: `calc(100% + ${stageMargin * 2}px)`,
      }}
    >
      <defs>
        {visibleSteps.map(({ opacity, step }) => {
          const offsetX = getCanvasDotGridPatternOffset(originX, step);
          const offsetY = getCanvasDotGridPatternOffset(originY, step);

          return (
            <pattern
              height={step}
              id={`${id}_${step}`}
              key={step}
              patternUnits="userSpaceOnUse"
              width={step}
            >
              <circle
                className="canvas-dot-grid-dot"
                cx={offsetX}
                cy={offsetY}
                opacity={opacity}
                r={dotRadius}
              />
            </pattern>
          );
        })}
      </defs>

      {visibleSteps.map(({ step }) => {
        return (
          <rect
            fill={`url(#${id}_${step})`}
            height="100%"
            key={step}
            width="100%"
          />
        );
      })}
    </svg>
  );
};

export const CanvasDotGrid = memo(CanvasDotGridComponent);
