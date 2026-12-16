import type {
  DesktopExportTarget,
  DesktopExportTargetInput,
} from "@punchpress/desktop-ipc";
import { useCallback, useEffect, useState } from "react";

const getDesktopExportTargets = () => {
  return typeof window === "undefined"
    ? undefined
    : window.electron?.exportTargets;
};

export const chooseExportFolder = () =>
  getDesktopExportTargets()?.chooseFolder();

export const useExportTargets = () => {
  const [targets, setTargets] = useState<DesktopExportTarget[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const refresh = useCallback(async () => {
    const api = getDesktopExportTargets();
    if (!api) {
      setTargets([]);
      setIsLoaded(true);
      return;
    }

    try {
      const nextTargets = await api.list();
      setTargets(Array.isArray(nextTargets) ? nextTargets : []);
    } catch (error) {
      console.error("Failed to load export targets", error);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refresh();

    const api = getDesktopExportTargets();
    if (!api?.onChange) {
      return;
    }

    return api.onChange(() => {
      void refresh();
    });
  }, [refresh]);

  const saveTarget = useCallback(async (input: DesktopExportTargetInput) => {
    const api = getDesktopExportTargets();
    if (!api) {
      throw new Error("Export targets are unavailable.");
    }

    const nextTargets = await api.save(input);
    setTargets(nextTargets);
    return nextTargets;
  }, []);

  const deleteTarget = useCallback(async (targetId: string) => {
    const api = getDesktopExportTargets();
    if (!api) {
      throw new Error("Export targets are unavailable.");
    }

    const nextTargets = await api.delete(targetId);
    setTargets(nextTargets);
    return nextTargets;
  }, []);

  return {
    deleteTarget,
    isAvailable: Boolean(getDesktopExportTargets()),
    isLoaded,
    refresh,
    saveTarget,
    targets,
  };
};
