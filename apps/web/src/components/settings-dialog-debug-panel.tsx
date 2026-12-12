import type { Editor } from "@punchpress/engine";
import { useEffect, useState } from "react";
import {
  CheckIcon,
  DuplicateIcon,
  RefreshIcon,
} from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import { useEditor } from "../editor-react/use-editor";

const getFormattedDebugDump = (editor: Editor) => {
  return JSON.stringify(editor.getDebugDump(), null, 2);
};

export const SettingsDialogDebugPanel = ({
  isActive,
}: {
  isActive: boolean;
}) => {
  const editor = useEditor();
  const [copyState, setCopyState] = useState("idle");
  const [dumpText, setDumpText] = useState("");

  useEffect(() => {
    if (!isActive) {
      return;
    }

    setDumpText(getFormattedDebugDump(editor));
    setCopyState("idle");
  }, [editor, isActive]);

  useEffect(() => {
    if (copyState !== "copied") {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setCopyState("idle");
    }, 1600);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [copyState]);

  const refreshDump = () => {
    const nextDump = getFormattedDebugDump(editor);

    setDumpText(nextDump);
    setCopyState("idle");

    return nextDump;
  };
  const handleCopyDump = async () => {
    try {
      const clipboard = window.navigator?.clipboard;
      const nextDump = refreshDump();

      if (!clipboard) {
        throw new Error("Clipboard API unavailable");
      }

      await clipboard.writeText(nextDump);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  };

  return (
    <>
      <div className="space-y-1">
        <h2 className="text-foreground text-(length:--dialog-title-text) font-semibold">
          Debug
        </h2>
        <p className="text-muted-foreground text-(length:--chrome-text)">
          Inspect the current editor debug dump and copy it to the clipboard for
          tests or agent workflows.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={refreshDump} size="chrome" variant="outline">
          <RefreshIcon />
          Refresh dump
        </Button>
        <Button onClick={handleCopyDump} size="chrome">
          {copyState === "copied" ? <CheckIcon /> : <DuplicateIcon />}
          {copyState === "copied" ? "Copied" : "Copy dump"}
        </Button>
        {copyState === "error" ? (
          <span className="text-muted-foreground text-(length:--chrome-text-sm)">
            Clipboard access failed. Refresh and copy from the panel content.
          </span>
        ) : null}
      </div>

      <div className="bg-muted/20 overflow-hidden rounded-(--surface-radius) border">
        <div className="border-b px-3 py-2 text-(length:--section-title-text) font-semibold tracking-(--section-title-tracking) text-(--section-title-color) [text-transform:var(--section-title-case)]">
          Debug dump
        </div>
        <pre className="text-foreground max-h-[320px] overflow-auto px-3 pt-2 pb-4 font-mono text-(length:--chrome-text-sm) leading-4 whitespace-pre-wrap">
          {dumpText}
        </pre>
      </div>
    </>
  );
};
