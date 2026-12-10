import type { SelectionEditResult } from "@punchpress/engine";
import { useEffect, useRef, useState } from "react";
import { useShowToast } from "@/components/ui/toast";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorPreviewValue } from "../../../../editor-react/use-editor-preview-value";

type GenerativeFillState =
  | { phase: "closed" }
  | { phase: "pending"; prompt: string }
  | { phase: "prompting"; prompt: string };

interface Outcome {
  next: "closed" | "prompting";
  toast?: { message: string; type: "error" | "info" | "warning" };
}

const OUTCOMES: Record<SelectionEditResult, Outcome> = {
  applied: { next: "closed" },
  cancelled: { next: "prompting" },
  failed: {
    next: "prompting",
    toast: { message: "Generative Fill failed. Try again.", type: "error" },
  },
  stale: {
    next: "closed",
    toast: {
      message:
        "The selection changed, so the Generative Fill result was dropped.",
      type: "info",
    },
  },
  unavailable: {
    next: "closed",
    toast: { message: "Generative Fill is unavailable.", type: "warning" },
  },
};

/** The task bar's inline Generative Fill: closed → prompting → pending. */
export const useGenerativeFill = () => {
  const editor = useEditor();
  const showToast = useShowToast();
  const [state, setState] = useState<GenerativeFillState>({ phase: "closed" });
  const controllerRef = useRef<AbortController | null>(null);
  const hasSelection = useEditorPreviewValue((activeEditor) =>
    Boolean(activeEditor.pixelSelection.current)
  );

  // Unmounting or deselecting cancels the request and clears the prompt.
  useEffect(() => () => abortRequest(controllerRef), []);

  useEffect(() => {
    if (!hasSelection) {
      abortRequest(controllerRef);
      setState({ phase: "closed" });
    }
  }, [hasSelection]);

  const generate = async () => {
    if (state.phase !== "prompting") {
      return;
    }

    const prompt = state.prompt.trim();

    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ phase: "pending", prompt });

    let outcome: Outcome;

    try {
      outcome =
        OUTCOMES[
          await editor.pixelSelection.requestEdit(prompt, {
            signal: controller.signal,
          })
        ];
    } catch (error) {
      console.error(error);
      outcome = {
        next: "prompting",
        toast: {
          message: `Generative Fill failed: ${
            error instanceof Error ? error.message : "Unknown error."
          }`,
          type: "error",
        },
      };
    }

    if (controllerRef.current !== controller) {
      return;
    }

    controllerRef.current = null;

    if (outcome.toast) {
      showToast({ ...outcome.toast, priority: "high" });
    }

    setState(
      outcome.next === "prompting"
        ? { phase: "prompting", prompt }
        : { phase: "closed" }
    );
  };

  return {
    cancel: () => controllerRef.current?.abort(),
    close: () => setState({ phase: "closed" }),
    generate,
    open: () => setState({ phase: "prompting", prompt: "" }),
    setPrompt: (prompt: string) => setState({ phase: "prompting", prompt }),
    state,
  };
};

// Clearing the ref keeps a settled request from toasting or setting state.
const abortRequest = (controllerRef: { current: AbortController | null }) => {
  controllerRef.current?.abort();
  controllerRef.current = null;
};
