import type {
  DesktopExportTarget,
  DesktopExportTargetInput,
} from "@punchpress/desktop-ipc";
import { type FormEvent, useState } from "react";
import { FolderIcon } from "@/components/icons/documents";
import { DeleteIcon } from "@/components/icons/editing";
import { ChevronLeftIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectItem,
  SelectValue,
  SelectPopup,
} from "@/components/ui/select";
import { chooseExportFolder } from "@/platform/use-export-targets";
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
      onBack();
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
      onBack();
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
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <div className="-ms-1.5 flex items-center gap-1">
        <Button
          aria-label="Back to destinations"
          type="button"
          onClick={onBack}
          size="icon-chrome"
          title="Back"
          variant="ghost"
        >
          <ChevronLeftIcon />
        </Button>
        <h2 className="text-foreground text-(length:--dialog-title-text) font-semibold">
          {isEditing ? "Edit destination" : "New destination"}
        </h2>
      </div>

      <div className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-3 text-(length:--chrome-text)">
        <Label htmlFor="export-target-name">Name</Label>
        <Input
          autoFocus
          id="export-target-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Destination name"
        />
        <span>Send via</span>
        <Select
          value={via}
          onValueChange={(value) => {
            if (!value) return;
            setVia(value);
            if (value === "Folder" && !output) setOutput("proof");
          }}
        >
          <SelectTrigger aria-label="Send via">
            <SelectValue />
          </SelectTrigger>
          <SelectPopup>
            <SelectItem value="Folder">Folder</SelectItem>
            <SelectItem value="Command">Command</SelectItem>
          </SelectPopup>
        </Select>
        {via === "Command" ? (
          <>
            <Label htmlFor="export-target-command">Command</Label>
            <Input
              id="export-target-command"
              className="font-mono"
              value={command}
              placeholder='my-tool publish "{dir}"'
              onChange={(event) => setCommand(event.target.value)}
            />
            <p className="text-muted-foreground col-start-2 text-(length:--chrome-text-sm)">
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
        <div className="col-span-2 my-1 border-t" />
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

      <div className="flex items-center justify-between gap-2 pt-1">
        {isEditing && onDelete ? (
          <Button
            disabled={isSubmitting}
            type="button"
            onClick={handleDelete}
            size="chrome"
            variant="destructive-soft"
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
          <Button disabled={isSubmitting} size="chrome" type="submit">
            Save
          </Button>
        </div>
      </div>
    </form>
  );
};
