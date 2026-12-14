import type { Editor } from "@punchpress/engine";
import { MissingDocumentFontsError } from "@punchpress/punch-schema";
import { useEffect, useEffectEvent, useState } from "react";
import { useShowToast } from "@/components/ui/toast";
import { useContainer } from "@/embed/container-context";
import { useWorkspace } from "@/workspace/use-workspace";
import { saveFileAs } from "./save-file-as";

const eventName = "punchpress:export-layers";
export const requestLayerExport = (container: HTMLElement, ids: string[]) =>
  container.dispatchEvent(new CustomEvent(eventName, { detail: ids }));

export const useExportRequest = (
  editor: Editor,
  onError: (reason: unknown) => void
) => {
  const container = useContainer();
  const workspace = useWorkspace();
  const showToast = useShowToast();
  const [ids, setIds] = useState<string[] | null>(null);
  const open = (requested: readonly string[]) => {
    const frames = editor.nodes.all.filter((node) => node.type === "artboard");
    const selected = requested.length
      ? [...requested]
      : frames.length === 1
        ? [frames[0].id]
        : [];
    const missing = editor.nodes.fonts.getMissing(
      selected.length ? selected : undefined
    );
    if (missing.length) {
      onError(new MissingDocumentFontsError(missing));
      return;
    }
    if (selected.length) {
      setIds(selected);
      return;
    }
    saveFileAs({
      baseName: workspace.activeTab.baseName,
      formats: ["svg"],
      encode: async () =>
        new Blob([await editor.document.export()], { type: "image/svg+xml" }),
    })
      .then((result) => {
        if (result)
          showToast({
            message: `Exported ${result.fileName}`,
            type: "success",
          });
      })
      .catch(onError);
  };
  const request = useEffectEvent((event: Event) =>
    open((event as CustomEvent<string[]>).detail)
  );
  useEffect(() => {
    container.addEventListener(eventName, request);
    return () => container.removeEventListener(eventName, request);
  }, [container]);
  return { open, ids, close: () => setIds(null) };
};
