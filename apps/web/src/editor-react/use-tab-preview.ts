import type { Editor } from "@punchpress/engine";
import type { ImageNodeDocument } from "@punchpress/punch-schema";
import { useEffect, useState } from "react";
import { getCanvas2dRasterDisplay } from "@/platform/raster/canvas2d-raster-display";
import { renderSvgPreview } from "@/platform/svg-preview";

const PREVIEW_SIZE = 120;

const previewImage = (
  editor: Editor,
  node: ImageNodeDocument
): ImageNodeDocument => {
  const surface = editor.rasterSurface?.getPresentation?.(node.id);
  if (!surface) return node;
  const scale = Math.min(
    1,
    PREVIEW_SIZE / Math.max(surface.width, surface.height)
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(surface.width * scale));
  canvas.height = Math.max(1, Math.round(surface.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return node;
  context.drawImage(surface.canvas, 0, 0, canvas.width, canvas.height);
  const bounds = getCanvas2dRasterDisplay(surface, {
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
    width: node.baseWidth ?? node.width,
    height: node.baseHeight ?? node.height,
  });
  return {
    ...node,
    baseX: bounds.x,
    baseY: bounds.y,
    baseWidth: bounds.width,
    baseHeight: bounds.height,
    src: canvas.toDataURL(),
    mimeType: "image/png",
  };
};

const renderTab = async (editor: Editor) => {
  const svg = editor.document.getThumbnail((node) =>
    previewImage(editor, node)
  );
  return svg ? renderSvgPreview(svg, PREVIEW_SIZE) : null;
};

type TabPreview = Awaited<ReturnType<typeof renderTab>>;

interface CachedTabPreview {
  coverFrameId: string | undefined;
  dirty: boolean;
  fontRevision: number;
  nodes: readonly unknown[];
  value: TabPreview;
}

const lastPreview = new WeakMap<Editor, CachedTabPreview>();

const matchesCachedPreview = (
  editor: Editor,
  cached: CachedTabPreview | undefined
) =>
  Boolean(
    cached &&
    !cached.dirty &&
    cached.nodes === editor.nodes.all &&
    cached.fontRevision === editor.getState().fontRevision &&
    cached.coverFrameId === editor.document.design.coverFrameId
  );

export const useTabPreview = (editor: Editor) => {
  const [element, ref] = useState<HTMLSpanElement | null>(null);
  const [preview, setPreview] = useState<TabPreview>(
    () => lastPreview.get(editor)?.value ?? null
  );
  useEffect(() => {
    setPreview(lastPreview.get(editor)?.value ?? null);
    if (!element) return;
    let visible = false;
    let revision = 0;
    let timer: number | undefined;
    let idle: number | undefined;
    const cancel = () => {
      revision++;
      window.clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
    };
    const render = () => {
      const request = revision;
      const nodesSnapshot = editor.nodes.all;
      const fontRevisionSnapshot = editor.getState().fontRevision;
      const coverFrameIdSnapshot = editor.document.design.coverFrameId;
      void renderTab(editor)
        .then((result) => {
          if (request !== revision) return;
          lastPreview.set(editor, {
            coverFrameId: coverFrameIdSnapshot,
            dirty: false,
            fontRevision: fontRevisionSnapshot,
            nodes: nodesSnapshot,
            value: result,
          });
          setPreview(result);
        })
        .catch((error: unknown) => {
          if (request !== revision) return;
          console.warn("Could not render tab preview", error);
          lastPreview.delete(editor);
          setPreview(null);
        });
    };
    const schedule = () => {
      const cached = lastPreview.get(editor);
      if (cached) {
        cached.dirty = true;
      }
      if (!visible) return;
      cancel();
      timer = window.setTimeout(() => {
        if (typeof window.requestIdleCallback === "function") {
          idle = window.requestIdleCallback(render, { timeout: 400 });
        } else {
          render();
        }
      }, 240);
    };
    const observer = new IntersectionObserver((entries) => {
      visible = entries.at(-1)?.isIntersecting ?? false;
      cancel();
      if (!visible) return;
      const cached = lastPreview.get(editor);
      if (matchesCachedPreview(editor, cached)) {
        if (cached) {
          setPreview(cached.value);
        }
        return;
      }
      render();
    });
    observer.observe(element);
    const unsubscribe = editor.subscribeDocumentChange(schedule);
    const unsubscribeFonts = editor.sessionStore.subscribe(
      (current, previous) => {
        if (current.fontRevision !== previous.fontRevision) schedule();
      }
    );
    return () => {
      visible = false;
      cancel();
      observer.disconnect();
      unsubscribe();
      unsubscribeFonts();
    };
  }, [editor, element]);
  return { ref, preview };
};
