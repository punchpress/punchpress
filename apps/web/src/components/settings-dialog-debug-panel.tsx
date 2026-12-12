import type { Editor } from "@punchpress/engine";
import { useState } from "react";
import {
  CheckIcon,
  DuplicateIcon,
  RefreshIcon,
} from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import { useCopyText } from "@/platform/use-copy-text";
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
  const { copy, copyState, reset: resetCopyState } = useCopyText();
  const [dumpText, setDumpText] = useState(() =>
    isActive ? getFormattedDebugDump(editor) : ""
  );
  const [syncedSource, setSyncedSource] = useState({ editor, isActive });

  if (syncedSource.editor !== editor || syncedSource.isActive !== isActive) {
    setSyncedSource({ editor, isActive });
    if (isActive) {
      setDumpText(getFormattedDebugDump(editor));
      resetCopyState();
    }
  }

  const refreshDump = () => {
    const nextDump = getFormattedDebugDump(editor);

    setDumpText(nextDump);
    resetCopyState();

    return nextDump;
  };
  const handleCopyDump = async () => {
    const nextDump = refreshDump();
    await copy(nextDump);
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
        {copyState === "failed" ? (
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
