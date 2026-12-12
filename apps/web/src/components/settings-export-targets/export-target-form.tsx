import type {
  DesktopExportTarget,
  DesktopExportTargetInput,
} from "@punchpress/desktop-ipc";
import { type FormEvent, useState } from "react";
import { DeleteIcon } from "@/components/icons/editing";
import { ChevronLeftIcon } from "@/components/icons/navigation";
import { SettingsGroup } from "@/components/settings-agents/settings-group";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
  const [includeSvg, setIncludeSvg] = useState(
    initialTarget?.includeSvg ?? true
  );
  const [includePng, setIncludePng] = useState(
    initialTarget?.includePng ?? true
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEditing = Boolean(initialTarget);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedCommand = command.trim();

    if (trimmedName.length === 0) {
      setError("Enter a name for this export target.");
      return;
    }

    if (trimmedCommand.length === 0) {
      setError("Enter a CLI command to run.");
      return;
    }

    if (!(includeSvg || includePng)) {
      setError("Include at least one output format (SVG or PNG).");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave({
        command: trimmedCommand,
        ...(initialTarget ? { id: initialTarget.id } : {}),
        includePng,
        includeSvg,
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
          aria-label="Back to export targets"
          onClick={onBack}
          size="icon-chrome"
          title="Back"
          variant="ghost"
        >
          <ChevronLeftIcon />
        </Button>
        <h2 className="text-foreground text-(length:--dialog-title-text) font-semibold">
          {isEditing ? "Edit Export Target" : "New Export Target"}
        </h2>
      </div>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label
            className="text-(length:--chrome-text) font-medium"
            htmlFor="export-target-name"
          >
            Name
          </Label>
          <Input
            autoFocus
            id="export-target-name"
            onChange={(event) => setName(event.target.value)}
            placeholder="My Library"
            value={name}
          />
        </div>

        <div className="space-y-1.5">
          <Label
            className="text-(length:--chrome-text) font-medium"
            htmlFor="export-target-command"
          >
            Command
          </Label>
          <Input
            className="font-mono"
            id="export-target-command"
            onChange={(event) => setCommand(event.target.value)}
            placeholder='my-tool publish "{dir}"'
            value={command}
          />
          <p className="text-muted-foreground text-(length:--chrome-text-sm)">
            Use <code className="text-foreground font-mono">{"{dir}"}</code>{" "}
            where the temporary export folder path should go, or omit it to
            append the folder path as the final argument.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <SettingsGroup.SectionTitle>Bundle Contents</SettingsGroup.SectionTitle>
        <SettingsGroup.Root>
          <SettingsGroup.Row>
            <Checkbox
              checked={includeSvg}
              id="export-target-include-svg"
              onCheckedChange={(checked: boolean) =>
                setIncludeSvg(Boolean(checked))
              }
            />
            <label
              className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5"
              htmlFor="export-target-include-svg"
            >
              <span className="text-foreground text-(length:--chrome-text)">
                Editable SVG
              </span>
              <span className="text-muted-foreground text-(length:--chrome-text-sm)">
                Export frame SVG files alongside deduplicated assets/ and fonts/
              </span>
            </label>
          </SettingsGroup.Row>
          <SettingsGroup.Row>
            <Checkbox
              checked={includePng}
              id="export-target-include-png"
              onCheckedChange={(checked: boolean) =>
                setIncludePng(Boolean(checked))
              }
            />
            <label
              className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5"
              htmlFor="export-target-include-png"
            >
              <span className="text-foreground text-(length:--chrome-text)">
                Full-resolution PNG
              </span>
              <span className="text-muted-foreground text-(length:--chrome-text-sm)">
                Export a 1x rendered PNG for each selected frame
              </span>
            </label>
          </SettingsGroup.Row>
        </SettingsGroup.Root>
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
            onClick={onBack}
            size="chrome"
            variant="outline"
          >
            Cancel
          </Button>
          <Button disabled={isSubmitting} size="chrome" type="submit">
            {isEditing ? "Save Changes" : "Add Target"}
          </Button>
        </div>
      </div>
    </form>
  );
};
