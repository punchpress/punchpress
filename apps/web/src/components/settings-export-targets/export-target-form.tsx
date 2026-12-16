import type {
  DesktopExportTarget,
  DesktopExportTargetInput,
} from "@punchpress/desktop-ipc";
import { type FormEvent, useState } from "react";
import { FolderIcon } from "@/components/icons/documents";
import { DeleteIcon } from "@/components/icons/editing";
import { TerminalIcon } from "@/components/icons/system";
import { Button } from "@/components/ui/button";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { chooseExportFolder } from "@/platform/use-export-targets";
import { useSettingsNavigation } from "../settings/settings-navigation";
import { SendFormat } from "./send-format";

interface ExportTargetFormProps {
  initialTarget: DesktopExportTarget | null;
  onBack: () => void;
  onDelete?: (targetId: string) => Promise<void>;
  onSave: (input: DesktopExportTargetInput) => Promise<void>;
}

export const ExportTargetForm = ({
  initialTarget,
  onBack,
  onDelete,
  onSave,
}: ExportTargetFormProps) => {
  const { confirm } = useSettingsNavigation();
  const [name, setName] = useState(initialTarget?.name ?? "");
  const [command, setCommand] = useState(initialTarget?.command ?? "");
  const [via, setVia] = useState(
    initialTarget && !initialTarget.folder ? "Command" : "Folder"
  );
  const [folder, setFolder] = useState(initialTarget?.folder ?? "");
  const [output, setOutput] = useState<DesktopExportTarget["output"]>(
    initialTarget ? initialTarget.output : "design"
  );
  const legacy = Boolean(initialTarget && !initialTarget.output);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEditing = Boolean(initialTarget);
  const dirty =
    name !== (initialTarget?.name ?? "") ||
    command !== (initialTarget?.command ?? "") ||
    folder !== (initialTarget?.folder ?? "") ||
    (via === "Command") !== Boolean(initialTarget && !initialTarget.folder) ||
    output !== (initialTarget ? initialTarget.output : "design");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedCommand = command.trim();

    if (trimmedName.length === 0) {
      setError("Enter a destination name.");
      return;
    }

    if (via === "Command" && trimmedCommand.length === 0) {
      setError("Enter a CLI command to run.");
      return;
    }

    if (via === "Folder" && !folder) {
      setError("Choose a destination folder.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave({
        command: via === "Command" ? trimmedCommand : "",
        ...(via === "Folder" ? { folder } : {}),
        ...(output ? { output } : {}),
        ...(initialTarget ? { id: initialTarget.id } : {}),
        includePng: output ? false : (initialTarget?.includePng ?? false),
        includeSvg: output ? false : (initialTarget?.includeSvg ?? false),
        name: trimmedName,
      });
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save export target."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!(initialTarget && onDelete)) {
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onDelete(initialTarget.id);
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete export target."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      data-settings-busy={isSubmitting ? "" : undefined}
      data-settings-dirty={dirty ? "" : undefined}
      className="flex min-w-0 flex-1 flex-col gap-4 p-(--dialog-pad)"
      onSubmit={handleSubmit}
    >
      <h3>Destination</h3>

      <div className="grid grid-cols-1 items-center gap-x-5 gap-y-2 text-(length:--chrome-text) sm:grid-cols-[104px_minmax(0,1fr)] sm:gap-y-3">
        <Label htmlFor="export-target-name">Name</Label>
        <Input
          size="field"
          autoFocus
          id="export-target-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Destination name"
        />
        <span>Send via</span>
        <IconSegmentedControl
          className="settings-segments grid-cols-2"
          aria-label="Send via"
          value={[via]}
          onValueChange={([value]) => {
            if (!value) return;
            setVia(value);
            if (value === "Folder" && !output) setOutput("proof");
          }}
        >
          <IconSegmentedControlItem value="Folder">
            <FolderIcon />
            Folder
          </IconSegmentedControlItem>
          <IconSegmentedControlItem value="Command">
            <TerminalIcon />
            Command
          </IconSegmentedControlItem>
        </IconSegmentedControl>
        {via === "Command" ? (
          <>
            <Label htmlFor="export-target-command">Command</Label>
            <Input
              size="field"
              id="export-target-command"
              className="font-mono"
              value={command}
              placeholder='my-tool publish "{dir}"'
              onChange={(event) => setCommand(event.target.value)}
            />
            <p className="text-muted-foreground text-(length:--chrome-text-sm) sm:col-start-2">
              <code>{"{dir}"}</code> is the temporary folder containing the
              exported files.
            </p>
          </>
        ) : (
          <>
            <span>Save to</span>
            <div className="flex min-w-0 items-center gap-2">
              <FolderIcon className="size-4 shrink-0" />
              <span className="flex-1 truncate" title={folder}>
                {folder || "Choose a folder"}
              </span>
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  try {
                    const path = await chooseExportFolder();
                    if (path) setFolder(path);
                  } catch {
                    setError("Could not open the folder picker.");
                  }
                }}
              >
                Choose…
              </Button>
            </div>
          </>
        )}
        <h3 className="mt-2 border-t pt-4 sm:col-span-2">Output</h3>
        <SendFormat
          output={output}
          setOutput={setOutput}
          legacy={legacy && via === "Command"}
        />
      </div>

      {error ? (
        <p className="text-destructive text-(length:--chrome-text-sm)">
          {error}
        </p>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
        {isEditing && onDelete ? (
          <Button
            disabled={isSubmitting}
            type="button"
            onClick={() =>
              confirm({
                label: "Delete",
                title: "Delete " + initialTarget?.name + "?",
                description:
                  "This removes the destination from Send To. Previously exported files will stay where they are.",
                proceed: handleDelete,
              })
            }
            size="chrome"
            variant="ghost"
            className="text-destructive"
          >
            <DeleteIcon />
            Delete
          </Button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          <Button
            disabled={isSubmitting}
            type="button"
            onClick={onBack}
            size="chrome"
            variant="outline"
          >
            Cancel
          </Button>
          <Button
            disabled={isSubmitting || !dirty}
            className="min-w-16"
            size="chrome"
            type="submit"
          >
            Save
          </Button>
        </div>
      </div>
    </form>
  );
};
