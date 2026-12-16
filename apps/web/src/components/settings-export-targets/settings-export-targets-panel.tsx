import type { DesktopExportTarget } from "@punchpress/desktop-ipc";
import { useState } from "react";
import { FolderIcon } from "@/components/icons/documents";
import { PlusIcon } from "@/components/icons/editing";
import { TerminalIcon } from "@/components/icons/system";
import { SettingsActionRow } from "@/components/settings/settings-action-row";
import { SettingsHeader } from "@/components/settings/settings-header";
import { Button } from "@/components/ui/button";
import { useExportTargets } from "@/platform/use-export-targets";
import { ExportTargetForm } from "./export-target-form";

type PanelView =
  | { kind: "list"; focusId?: string | null }
  | { kind: "create" }
  | { kind: "edit"; targetId: string };

const formatIncludedOutputs = (target: DesktopExportTarget) => {
  if (target.output)
    return {
      design: "Full .design",
      proof: "JPG · 1,000 px",
      print: "PNG · Transparent",
      vector: "SVG",
    }[target.output];
  const parts: string[] = [];
  if (target.includeSvg) parts.push("SVG");
  if (target.includePng) parts.push("PNG");
  return parts.join(" + ");
};

export const SettingsExportTargetsPanel = () => {
  const { deleteTarget, saveTarget, targets, isLoaded } = useExportTargets();
  const [view, setView] = useState<PanelView>({ kind: "list" });
  const target =
    view.kind === "edit"
      ? targets.find((item) => item.id === view.targetId)
      : null;
  const close = (focusId: string | null = null) =>
    setView({ kind: "list", focusId });
  if (view.kind !== "list" && target !== undefined) {
    const onBack = () => close(target?.id);
    return (
      <>
        <SettingsHeader
          title={target ? "Edit " + target.name : "New destination"}
          back={{ section: "Send To", onBack }}
        />
        <ExportTargetForm
          initialTarget={target}
          onBack={onBack}
          onDelete={async (id) => {
            await deleteTarget(id);
            close();
          }}
          onSave={async (input) => {
            const saved = await saveTarget(input);
            close(
              input.id ??
                saved.find((item) => !targets.some((old) => old.id === item.id))
                  ?.id
            );
          }}
        />
      </>
    );
  }
  const focusId = view.kind === "list" ? view.focusId : null;
  return (
    <>
      <SettingsHeader title="Send To" />
      <div className="space-y-3 p-(--dialog-pad)">
        <p className="text-muted-foreground">
          Destinations appear in the Send To menu when you right-click a frame.
        </p>
        <div
          data-setting="destinations"
          className="flex items-center justify-between"
        >
          <h3>Destinations</h3>
          <Button
            autoFocus={focusId === null}
            variant="outline"
            onClick={() => setView({ kind: "create" })}
          >
            <PlusIcon /> Add destination
          </Button>
        </div>
        {isLoaded && (
          <div className="settings-list">
            {targets.length === 0 && (
              <p className="text-muted-foreground p-3">No destinations yet.</p>
            )}
            {targets.map((item) => (
              <SettingsActionRow
                key={item.id}
                icon={item.folder ? FolderIcon : TerminalIcon}
                name={item.name}
                summary={formatIncludedOutputs(item)}
                autoFocus={focusId === item.id}
                action="Edit"
                onAction={() => setView({ kind: "edit", targetId: item.id })}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
};
