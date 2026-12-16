import { useState } from "react";
import { CropIcon } from "@/components/icons/documents";
import { DeleteIcon, PlusIcon } from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
import { Input } from "@/components/ui/input";
import {
  presetName,
  readExportSizes,
  saveExportSizes,
  type SizePreset,
} from "@/platform/export-presets";
import { isExportSize, MAX_EXPORT_EDGE } from "@/platform/export-size";
import { SettingsActionRow } from "./settings-action-row";
import { SettingsHeader } from "./settings-header";
import { useSettingsNavigation } from "./settings-navigation";

const modes = ["Longest edge", "Dimensions", "Scale"];
const draftFor = (item?: SizePreset) => {
  if (typeof item === "object") {
    if ("percent" in item)
      return { mode: "Scale", width: String(item.percent), height: "" };
    return {
      mode: "Dimensions",
      width: String(item.width),
      height: String(item.height),
    };
  }
  return { mode: "Longest edge", width: item ? String(item) : "", height: "" };
};

type View = { index: number } | { focus?: string | null };

export const SizeSettings = () => {
  const [items, setItems] = useState(readExportSizes);
  const [view, setView] = useState<View>({});
  if ("index" in view) {
    const item = items[view.index];
    return (
      <SizeEditor
        items={items}
        index={view.index}
        onBack={() => setView({ focus: item ? presetName(item) : null })}
        onSave={(next, focus) => {
          saveExportSizes(next);
          setItems(next);
          setView({ focus });
        }}
      />
    );
  }
  return (
    <>
      <SettingsHeader title="Size presets" />
      <div className="space-y-3 p-(--dialog-pad)">
        <p className="text-muted-foreground">
          Use these sizes when exporting frames and selections. Original size is
          always available.
        </p>
        <div
          className="flex items-center justify-between"
          data-setting="presets"
        >
          <h3>Saved sizes</h3>
          <Button
            variant="outline"
            autoFocus={view.focus === null}
            onClick={() => setView({ index: items.length })}
          >
            <PlusIcon />
            Add preset
          </Button>
        </div>
        <div className="settings-list">
          {!items.length && (
            <p className="text-muted-foreground p-3">No saved sizes yet.</p>
          )}
          {items.map((item, index) => (
            <SettingsActionRow
              key={presetName(item)}
              icon={CropIcon}
              name={
                typeof item === "number"
                  ? item + " px"
                  : "percent" in item
                    ? item.percent + "%"
                    : presetName(item)
              }
              action="Edit"
              actionLabel={"Edit " + presetName(item)}
              autoFocus={view.focus === presetName(item)}
              onAction={() => setView({ index })}
              summary={draftFor(item).mode}
            />
          ))}
        </div>
      </div>
    </>
  );
};

function SizeEditor({
  items,
  index,
  onSave,
  onBack,
}: {
  items: SizePreset[];
  index: number;
  onBack: () => void;
  onSave: (items: SizePreset[], focus: string | null) => void;
}) {
  const { confirm } = useSettingsNavigation();
  const item = items[index];
  const initial = draftFor(item);
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const { mode, width, height } = draft;
  const dimensions = mode === "Dimensions";
  const scale = mode === "Scale";
  const dirty =
    mode !== initial.mode ||
    width !== initial.width ||
    height !== initial.height;
  const save = (preset?: SizePreset) => {
    const next = [...items];
    if (preset !== undefined) next[index] = preset;
    else next.splice(index, 1);
    try {
      onSave(next, preset === undefined ? null : presetName(preset));
    } catch {
      setError("Unable to save presets on this device.");
    }
  };
  const submit = () => {
    const w = Number(width),
      h = Number(height);
    if (
      !(scale
        ? Number.isFinite(w) && w > 0
        : isExportSize(w) && (!dimensions || isExportSize(h)))
    ) {
      setError(
        scale
          ? "Use a positive percentage."
          : "Enter whole pixels from 1 to " + MAX_EXPORT_EDGE + "."
      );
      return;
    }
    const next = scale
      ? { percent: w }
      : dimensions
        ? { width: w, height: h }
        : w;
    if (
      items.some(
        (other, i) => i !== index && presetName(other) === presetName(next)
      )
    ) {
      setError("That size is already saved.");
      return;
    }
    save(next);
  };
  return (
    <>
      <SettingsHeader
        title={item ? "Edit preset" : "New preset"}
        back={{ section: "Size presets", onBack }}
      />
      <form
        className="flex flex-1 flex-col gap-4 p-(--dialog-pad)"
        data-settings-dirty={dirty ? "preset" : undefined}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <h3>Export size</h3>
        <div className="grid grid-cols-1 items-center gap-x-5 gap-y-3 sm:grid-cols-[104px_minmax(0,1fr)]">
          <span>Sizing</span>
          <IconSegmentedControl
            className="settings-segments grid-cols-3"
            aria-label="Sizing"
            value={[mode]}
            onValueChange={([next]) => {
              if (!next || next === mode) return;
              setError("");
              setDraft(
                next === initial.mode
                  ? initial
                  : { mode: next, width: "", height: "" }
              );
            }}
          >
            {modes.map((value) => (
              <IconSegmentedControlItem key={value} value={value}>
                {value}
              </IconSegmentedControlItem>
            ))}
          </IconSegmentedControl>
          <span>{dimensions ? "Width × height" : mode}</span>
          <div className="flex min-w-0 items-center gap-2">
            <Input
              size="field"
              autoFocus
              type="number"
              step="any"
              aria-label={dimensions ? "Width" : mode}
              placeholder={dimensions ? "Width" : scale ? "100" : "1000"}
              value={width}
              onChange={(event) =>
                setDraft({ ...draft, width: event.target.value })
              }
            />
            {dimensions && (
              <>
                ×
                <Input
                  size="field"
                  type="number"
                  step="any"
                  aria-label="Height"
                  placeholder="Height"
                  value={height}
                  onChange={(event) =>
                    setDraft({ ...draft, height: event.target.value })
                  }
                />
              </>
            )}
            <span className="text-muted-foreground">{scale ? "%" : "px"}</span>
          </div>
          <p className="text-muted-foreground text-(length:--chrome-text-sm) sm:col-start-2">
            {dimensions
              ? "Exports at this exact size. Artwork may stretch if the proportions differ."
              : scale
                ? "Scales both dimensions by the same percentage."
                : "Fits the longer side to this size and preserves the aspect ratio."}
          </p>
        </div>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="mt-auto flex items-center justify-end gap-2 border-t pt-3">
          {item && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive me-auto"
              onClick={() =>
                confirm({
                  label: "Delete",
                  title: "Delete " + presetName(item) + "?",
                  description:
                    "This size will be removed from the export menu.",
                  proceed: () => save(),
                })
              }
            >
              <DeleteIcon />
              Delete
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onBack}>
            Cancel
          </Button>
          <Button type="submit" disabled={!dirty} className="min-w-16">
            Save
          </Button>
        </div>
      </form>
    </>
  );
}
