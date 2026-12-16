import type {
  LocalFontOption,
  TextNodeDocument,
} from "@punchpress/punch-schema";
import { useEffect, useState } from "react";
import { useEditor } from "./use-editor";
import { useEditorValue } from "./use-editor-value";

export const useFontAudition = (
  nodeId: string | undefined,
  active: LocalFontOption | null
) => {
  const editor = useEditor();

  useEffect(() => {
    if (!nodeId) return;
    return editor.nodes.fonts.browse();
  }, [editor, nodeId]);
  useEffect(() => {
    if (!nodeId) return;
    if (!active) {
      editor.nodes.fonts.audition(null);
      return;
    }
    const timer = setTimeout(() => {
      if (editor.selection.id === nodeId) editor.nodes.fonts.audition(active);
    }, 45);
    return () => clearTimeout(timer);
  }, [editor, nodeId, active]);
};

export const usePendingChoice = (
  node: TextNodeDocument | null,
  page: string,
  commit: (font: LocalFontOption) => void
) => {
  const editor = useEditor();
  const [choice, setChoice] = useState<{
    font: LocalFontOption;
    source: TextNodeDocument;
    page: string;
  } | null>(null);
  const status = useEditorValue(
    (e) => choice && e.nodes.fonts.getPreviewState(choice.font)
  );
  if (
    choice &&
    (choice.source !== node || choice.page !== page || status === "error")
  )
    setChoice(null);
  const pending =
    choice?.source === node && choice.page === page && status !== "error"
      ? choice.font
      : null;
  useEffect(() => {
    if (
      pending &&
      status === "ready" &&
      node === editor.nodes.get(editor.selection.id)
    ) {
      setChoice(null);
      commit(pending);
    }
  }, [commit, editor, node, pending, status]);
  const request = (font: LocalFontOption) => {
    if (!node || editor.nodes.fonts.getPreviewState(font) === "ready") {
      commit(font);
      return;
    }
    editor.nodes.fonts.preloadOptions([font]);
    setChoice({ font, source: node, page });
  };
  return { pending, request };
};
