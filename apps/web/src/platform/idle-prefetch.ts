import type { Editor } from "@punchpress/engine";
import { useEffect, useRef } from "react";

const createCachedLoader = <T>(load: () => Promise<T>) => {
  let pending: Promise<T> | null = null;
  return () => {
    pending ??= load().catch((error) => {
      pending = null;
      throw error;
    });
    return pending;
  };
};

export const loadStudioWorkspace = createCachedLoader(
  () => import("@/embed/studio-workspace")
);

export const loadExportDialog = createCachedLoader(
  () => import("@/components/export/export-dialog")
);

export const loadSettingsDialog = createCachedLoader(
  () => import("@/components/settings-dialog")
);

export const loadDesktopAgentHandler = createCachedLoader(
  () => import("./agent/desktop-agent-handler")
);

const logPrefetchFailure = (label: string) => (error: unknown) => {
  console.warn(`[prefetch] ${label} background load failed`, error);
};

const scheduleIdleSlice = (task: () => void, timeoutMs: number) => {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(task, { timeout: timeoutMs });
    return () => window.cancelIdleCallback(id);
  }

  const timer = window.setTimeout(task, Math.min(timeoutMs, 150));
  return () => window.clearTimeout(timer);
};

let prefetchStarted = false;

export const useIdlePrefetch = (editor: Editor) => {
  const editorRef = useRef(editor);
  editorRef.current = editor;

  useEffect(() => {
    if (prefetchStarted || typeof window === "undefined") {
      return;
    }

    let canceled = false;
    let cancelPending: (() => void) | null = null;

    const tasks: Array<() => void> = [
      () => {
        editorRef.current.document.design.warm();
      },
      () => {
        void loadExportDialog().catch(logPrefetchFailure("export-dialog"));
      },
      () => {
        void loadSettingsDialog().catch(logPrefetchFailure("settings-dialog"));
      },
    ];

    if (window.electron?.agentTools) {
      tasks.push(() => {
        void loadDesktopAgentHandler().catch(
          logPrefetchFailure("desktop-agent-handler")
        );
      });
    }

    const runNext = (index: number) => {
      if (canceled || index >= tasks.length) {
        return;
      }

      cancelPending = scheduleIdleSlice(() => {
        if (canceled) {
          return;
        }
        tasks[index]?.();
        runNext(index + 1);
      }, 1200);
    };

    const rafId = window.requestAnimationFrame(() => {
      if (canceled || prefetchStarted) {
        return;
      }
      prefetchStarted = true;
      void loadStudioWorkspace()
        .catch(logPrefetchFailure("studio-workspace"))
        .finally(() => {
          runNext(0);
        });
    });

    return () => {
      canceled = true;
      window.cancelAnimationFrame(rafId);
      cancelPending?.();
    };
  }, []);
};
