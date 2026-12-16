import type { Editor } from "@punchpress/engine";
import { useState } from "react";
import {
  CheckIcon,
  DuplicateIcon,
  RefreshIcon,
} from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useEditor } from "@/editor-react/use-editor";
import { useCopyText } from "@/platform/use-copy-text";
import { SettingsHeader } from "./settings-header";

const statusLabel = (state: string) =>
  state.charAt(0).toUpperCase() + state.slice(1).replaceAll("-", " ");

const systemSummary = (editor: Editor) => {
  const versions = window.electron?.versions;
  return {
    Application: window.electron ? "PunchPress desktop" : "PunchPress web",
    ...(versions
      ? {
          Electron: versions.electron,
          Chromium: versions.chrome,
          "Node.js": versions.node,
        }
      : {}),
    "Font catalog": statusLabel(editor.nodes.fonts.catalogState),
    "Font loading": statusLabel(editor.nodes.fonts.bootstrapState),
    "Window size": window.innerWidth + " × " + window.innerHeight + " px",
    "Display scale": Math.round(window.devicePixelRatio * 100) + "%",
  };
};

const showPreview = (node: HTMLPreElement | null) => {
  node?.scrollIntoView({ block: "nearest" });
};

export const Diagnostics = () => {
  const editor = useEditor();
  const { copy, copyState, reset } = useCopyText();
  const [summary, setSummary] = useState(() => systemSummary(editor));
  const [details, setDetails] = useState<string | null>(null);
  const [raw, setRaw] = useState(false);
  const [failed, setFailed] = useState(false);
  const generate = (include: boolean) => {
    reset();
    const system = systemSummary(editor);
    setSummary(system);
    setFailed(false);
    try {
      setDetails(
        include
          ? JSON.stringify(
              { system, documentDetails: editor.getDebugDump() },
              null,
              2
            )
          : null
      );
    } catch {
      setDetails(null);
      setFailed(true);
    }
  };
  const report = details ?? JSON.stringify(summary, null, 2);
  return (
    <>
      <SettingsHeader title="Diagnostics" />
      <div className="space-y-4 p-(--dialog-pad)" data-setting="report">
        <div className="space-y-1">
          <h3>Diagnostic report</h3>
          <p className="text-muted-foreground">
            Share app, font and display details to help troubleshoot a problem.
          </p>
        </div>
        <div className="space-y-1">
          <Label className="flex items-center gap-2" htmlFor="include-document">
            <Checkbox
              id="include-document"
              checked={details !== null}
              onCheckedChange={(checked: boolean) => generate(checked)}
            />
            Include document contents
          </Label>
          <p className="text-muted-foreground ps-6 text-(length:--chrome-text-sm)">
            {details
              ? "This report includes artwork, text and editing details. Review it before sharing."
              : "Artwork and text are excluded by default."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => copy(report)}>
            {copyState === "copied" ? <CheckIcon /> : <DuplicateIcon />}
            {copyState === "copied" ? "Copied" : "Copy report"}
          </Button>
          <Button
            variant="outline"
            aria-expanded={raw}
            onClick={() => setRaw(!raw)}
          >
            {raw ? "Hide JSON" : "View JSON"}
          </Button>
          {raw && (
            <Button variant="ghost" onClick={() => generate(details !== null)}>
              <RefreshIcon /> Refresh
            </Button>
          )}
        </div>
        {failed && (
          <p role="alert">
            Couldn’t include this document. Only system details are available.
          </p>
        )}
        {copyState === "failed" && (
          <p role="alert">Open View JSON and copy the report manually.</p>
        )}
        {raw && (
          <pre
            ref={showPreview}
            className="settings-list bg-background max-h-64 overflow-auto p-3 font-mono text-(length:--chrome-text-sm) wrap-anywhere whitespace-pre-wrap select-text"
          >
            {report}
          </pre>
        )}
      </div>
    </>
  );
};
