import {
  type Editor,
  PERF_SPANS,
  setPerfLogConfig,
  shouldIgnoreGlobalShortcutTarget,
} from "@punchpress/engine";
import { type ReactNode, useEffect, useState } from "react";
import { useEditor } from "../editor-react/use-editor";
import { useFocusedEditorKeyDown } from "../embed/use-focused-editor-key-down";
import type { PerformanceBenchmarkOptions } from "./performance-benchmark-types";
import { PerformanceContext } from "./performance-context";
import { PerformanceController } from "./performance-controller";
import { getPerfTimingLogConfig } from "./performance-url-flags";

const HUD_SHORTCUT_KEY = "p";

let benchmarksModulePromise: Promise<
  typeof import("./performance-benchmarks")
> | null = null;

const loadPerformanceBenchmarks = () => {
  benchmarksModulePromise ??= import("./performance-benchmarks").catch(
    (error) => {
      benchmarksModulePromise = null;
      throw error;
    }
  );
  return benchmarksModulePromise;
};

export const PerformanceProvider = ({ children }: { children: ReactNode }) => {
  const editor = useEditor();
  const [controller] = useState(() => new PerformanceController());

  useEffect(() => {
    setPerfLogConfig(getPerfTimingLogConfig());

    return () => {
      setPerfLogConfig(null);
      controller.dispose();
    };
  }, [controller]);

  useEffect(() => {
    const updateNodeStats = (state = editor.getState()) => {
      if (!controller.isRuntimeActive()) {
        return;
      }

      controller.setNodeStats({
        selectedNodeCount: state.selectedNodeIds.length,
        totalNodeCount: state.nodes.length,
        visibleTextNodeCount: state.nodes.filter(
          (node: { id: string; type: string }) => {
            return (
              node.type === "text" && editor.nodes.isEffectivelyVisible(node.id)
            );
          }
        ).length,
      });
    };

    let previousNodes = editor.nodes.all;
    let previousSelectedNodeIds = editor.selection.ids;
    let previousRuntimeActive = controller.isRuntimeActive();

    const unsubscribeController = controller.subscribe(() => {
      const runtimeActive = controller.isRuntimeActive();

      if (runtimeActive && !previousRuntimeActive) {
        updateNodeStats();
      }

      previousRuntimeActive = runtimeActive;
    });
    const unsubscribeStore = editor.sessionStore.subscribe(
      (state: ReturnType<Editor["getState"]>) => {
        const nodesChanged = state.nodes !== previousNodes;
        const selectionChanged =
          state.selectedNodeIds !== previousSelectedNodeIds;

        previousNodes = state.nodes;
        previousSelectedNodeIds = state.selectedNodeIds;

        if (!(nodesChanged || selectionChanged)) {
          return;
        }

        updateNodeStats(state);
      }
    );

    return () => {
      unsubscribeController();
      unsubscribeStore();
    };
  }, [controller, editor]);

  useFocusedEditorKeyDown((event) => {
    if (
      shouldIgnoreGlobalShortcutTarget(event.target) ||
      event.altKey ||
      !event.shiftKey ||
      !(event.metaKey || event.ctrlKey) ||
      event.key.toLowerCase() !== HUD_SHORTCUT_KEY
    ) {
      return;
    }

    event.preventDefault();
    controller.toggleHud();
  });

  useEffect(() => {
    const win = window as Window & {
      __PUNCHPRESS_PERF__?: {
        getLiveFramesSnapshot: () => ReturnType<
          PerformanceController["getLiveFramesSnapshot"]
        >;
        getSnapshot: () => ReturnType<PerformanceController["getSnapshot"]>;
        listBenchmarks: () => Promise<
          (typeof import("./performance-benchmarks"))["performanceBenchmarks"]
        >;
        setTimingLogEnabled: (enabled: boolean) => void;
        setHudOpen: (open: boolean) => void;
        runBenchmark: (
          benchmarkId: string,
          options?: PerformanceBenchmarkOptions
        ) => ReturnType<PerformanceController["runBenchmark"]>;
        toggleHud: () => void;
      };
    };

    win.__PUNCHPRESS_PERF__ = {
      getLiveFramesSnapshot: controller.getLiveFramesSnapshot,
      getSnapshot: controller.getSnapshot,
      listBenchmarks: () =>
        loadPerformanceBenchmarks().then(
          (module) => module.performanceBenchmarks
        ),
      setTimingLogEnabled: (enabled: boolean) => {
        setPerfLogConfig(
          enabled
            ? {
                enabled: true,
                labels: [
                  "pointer.down*",
                  "selection.*",
                  "store.selection*",
                  "transform.*",
                  "layers.*",
                  "render.*",
                  PERF_SPANS.hoverNodeSet,
                ],
                thresholdMs: 0,
              }
            : null
        );
      },
      setHudOpen: controller.setHudOpen,
      runBenchmark: async (
        benchmarkId: string,
        options?: PerformanceBenchmarkOptions
      ) => {
        const { findPerformanceBenchmark } = await loadPerformanceBenchmarks();
        const benchmark = findPerformanceBenchmark(benchmarkId);

        if (!benchmark) {
          throw new Error(`Unknown benchmark: ${benchmarkId}`);
        }

        return await controller.runBenchmark(editor, benchmark, options);
      },
      toggleHud: controller.toggleHud,
    };

    return () => {
      if (win.__PUNCHPRESS_PERF__) {
        win.__PUNCHPRESS_PERF__ = undefined;
      }
    };
  }, [controller, editor]);

  return (
    <PerformanceContext.Provider value={controller}>
      {children}
    </PerformanceContext.Provider>
  );
};
