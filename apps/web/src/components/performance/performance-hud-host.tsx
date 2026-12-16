import { lazy, Suspense } from "react";
import { usePerformanceLiveCapture } from "../../performance/use-performance-live-capture";
import { usePerformanceValue } from "../../performance/use-performance-value";

const LazyPerformanceHud = lazy(() =>
  import("./performance-hud").then((module) => ({
    default: module.PerformanceHud,
  }))
);

export const PerformanceHudHost = () => {
  const hudOpen = usePerformanceValue((state) => state.hudOpen);

  usePerformanceLiveCapture(hudOpen);

  if (!hudOpen) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <LazyPerformanceHud />
    </Suspense>
  );
};
