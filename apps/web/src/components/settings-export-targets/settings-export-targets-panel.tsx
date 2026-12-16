import type { DesktopExportTarget } from "@punchpress/desktop-ipc";
import { useState } from "react";
import { DeleteIcon, EditIcon, PlusIcon } from "@/components/icons/editing";
import { TerminalIcon } from "@/components/icons/system";
import { SettingsGroup } from "@/components/settings-agents/settings-group";
import { Button } from "@/components/ui/button";
import { useExportTargets } from "@/platform/use-export-targets";
import { ExportTargetForm } from "./export-target-form";

type PanelView =
  | { kind: "list" }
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
  if (target.includeSvg) {
    parts.push("SVG");
  }
  if (target.includePng) {
    parts.push("PNG");
  }
  return parts.join(" + ");
};

export const SettingsExportTargetsPanel = () => {
  const { deleteTarget, saveTarget, targets } = useExportTargets();
  const [view, setView] = useState<PanelView>({ kind: "list" });

  if (view.kind === "create") {
    return (
      <ExportTargetForm
        initialTarget={null}
        onBack={() => setView({ kind: "list" })}
        onSave={async (input) => {
          await saveTarget(input);
        }}
      />
    );
  }

  if (view.kind === "edit") {
    const editingTarget =
      targets.find((candidate) => candidate.id === view.targetId) ?? null;

    if (editingTarget) {
      return (
        <ExportTargetForm
          initialTarget={editingTarget}
          onBack={() => setView({ kind: "list" })}
          onDelete={async (targetId) => {
            await deleteTarget(targetId);
          }}
          onSave={async (input) => {
            await saveTarget(input);
          }}
        />
      );
    }
  }

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-foreground text-(length:--dialog-title-text) font-semibold">
            Send To
          </h2>
          <p className="text-muted-foreground text-(length:--chrome-text)">
            Send frames to a folder or command from the frame menu.
          </p>
        </div>
        <Button onClick={() => setView({ kind: "create" })} size="chrome">
          <PlusIcon />
          Add destination
        </Button>
      </div>

      {targets.length === 0 ? (
        <SettingsGroup.Root>
          <SettingsGroup.Row className="flex-col items-start gap-2 py-4">
            <div className="text-foreground flex items-center gap-2">
              <TerminalIcon className="size-4 opacity-70" />
              <span className="text-(length:--chrome-text) font-medium">
                No destinations yet
              </span>
            </div>
            <p className="text-muted-foreground text-(length:--chrome-text-sm)">
              Choose a folder or enter a command such as{" "}
              <code className="text-foreground font-mono">
                {'my-tool publish "{dir}"'}
              </code>{" "}
              to publish selected frames directly from the Frame context menu or
              Export menu.
            </p>
          </SettingsGroup.Row>
        </SettingsGroup.Root>
      ) : (
        <div className="space-y-2">
          <SettingsGroup.SectionTitle>Destinations</SettingsGroup.SectionTitle>
          <SettingsGroup.Root>
            {targets.map((target) => (
              <SettingsGroup.Row key={target.id}>
                <SettingsGroup.Text
                  detail={
                    <span className="flex min-w-0 items-center gap-2">
                      <code className="truncate font-mono">
                        {target.folder ?? target.command}
                      </code>
                      <span className="bg-muted text-muted-foreground shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium">
                        {formatIncludedOutputs(target)}
                      </span>
                    </span>
                  }
                  title={target.name}
                />
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    aria-label={`Edit ${target.name}`}
                    onClick={() =>
                      setView({ kind: "edit", targetId: target.id })
                    }
                    size="icon-chrome"
                    title="Edit target"
                    variant="ghost"
                  >
                    <EditIcon />
                  </Button>
                  <Button
                    aria-label={`Delete ${target.name}`}
                    onClick={() => {
                      deleteTarget(target.id).catch((error) =>
                        console.error(error)
                      );
                    }}
                    size="icon-chrome"
                    title="Delete target"
                    variant="ghost"
                  >
                    <DeleteIcon />
                  </Button>
                </div>
              </SettingsGroup.Row>
            ))}
          </SettingsGroup.Root>
        </div>
      )}
    </>
  );
};
