import { PlayIcon } from "@/components/icons/status";
import { Button } from "@/components/ui/button";
import { performanceBenchmarks } from "../../performance/performance-benchmarks";
import {
  PerformanceBenchmarkConfirmDialog,
  usePerformanceBenchmarkRunner,
} from "../../performance/use-performance-benchmark-runner";
import { usePerformanceController } from "../../performance/use-performance-controller";
import { usePerformanceValue } from "../../performance/use-performance-value";
import { PerformanceScenarioSelect } from "./performance-scenario-select";

export const PerformanceHudControls = () => {
  const controller = usePerformanceController();
  const benchmarkStatus = usePerformanceValue((state) => state.benchmarkStatus);
  const selectedBenchmarkId = usePerformanceValue((state) => {
    return state.selectedBenchmarkId || performanceBenchmarks[0]?.id || "";
  });
  const {
    cancelBenchmarkRun,
    confirmBenchmarkRun,
    isConfirmOpen,
    requestBenchmarkRun,
  } = usePerformanceBenchmarkRunner();
  const selectedBenchmark =
    performanceBenchmarks.find(
      (benchmark) => benchmark.id === selectedBenchmarkId
    ) || performanceBenchmarks[0];
  const benchmarkOptions = performanceBenchmarks.map((benchmark) => ({
    label: benchmark.label,
    value: benchmark.id,
  }));

  return (
    <div className="ml-auto grid min-w-[18rem] shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2.5 pr-12 pl-4">
      <PerformanceScenarioSelect
        onValueChange={controller.setSelectedBenchmarkId}
        options={benchmarkOptions}
        value={selectedBenchmarkId}
      />
      <Button
        className="[&_svg]:mx-0"
        disabled={!selectedBenchmark || benchmarkStatus === "running"}
        onClick={() => {
          void requestBenchmarkRun(selectedBenchmark);
        }}
        size="field"
        variant="outline"
      >
        <PlayIcon className="size-3.5 shrink-0 fill-current stroke-none" />
        {benchmarkStatus === "running" ? "Running\u2026" : "Run"}
      </Button>

      <PerformanceBenchmarkConfirmDialog
        benchmarkLabel={selectedBenchmark?.label}
        onConfirm={confirmBenchmarkRun}
        onOpenChange={(open) => {
          if (!open) {
            cancelBenchmarkRun();
          }
        }}
        open={isConfirmOpen}
      />
    </div>
  );
};
