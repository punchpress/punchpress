import { useState } from "react";
import { DeleteIcon, PlusIcon } from "@/components/icons/editing";
import { ChevronDownIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  PopoverTitle,
} from "@/components/ui/popover";
import {
  applyPreset,
  presetChoices,
  presetName,
  readExportSizes,
  saveExportSizes,
  type SizePreset,
} from "@/platform/export-presets";
import { outputSize, type Size, type SizeDraft } from "@/platform/export-size";

interface Props {
  source: Size;
  draft: SizeDraft;
  change: (next?: SizeDraft) => void;
}

export const ExportPresets = ({ source, draft, change }: Props) => {
  const [open, setOpen] = useState(false);
  const [presets, setPresets] = useState(readExportSizes);
  const [error, setError] = useState(false);
  const size = outputSize(source, draft);
  const choices = size
    ? presetChoices(draft, size).filter(
        (option) =>
          !presets.some((item) => presetName(item) === presetName(option))
      )
    : [];
  const update = (next: SizePreset[]) => {
    try {
      saveExportSizes(next);
      setPresets(next);
      setError(false);
    } catch {
      setError(true);
    }
  };
  const choose = (next?: SizeDraft) => {
    change(next);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" size="field" />}>
        Presets
        <ChevronDownIcon className={open ? "rotate-180" : ""} />
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        className="w-56 max-w-[calc(100vw-2rem)] p-(--menu-pad)"
      >
        <PopoverTitle className="sr-only">Size presets</PopoverTitle>
        <div className="grid max-h-52 gap-0.5 overflow-y-auto">
          <Button
            variant="ghost"
            className="justify-start"
            onClick={() => choose()}
          >
            Original size
          </Button>
          {presets.map((item) => {
            const name = presetName(item);
            return (
              <div key={name} className="flex items-center">
                <Button
                  className="min-w-0 flex-1 justify-start"
                  variant="ghost"
                  onClick={() => choose(applyPreset(source, item))}
                >
                  <span className="truncate">{name}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon-chrome"
                  className="text-muted-foreground hover:text-destructive"
                  aria-label={"Remove " + name}
                  title={"Remove " + name}
                  onClick={() =>
                    update(presets.filter((value) => value !== item))
                  }
                >
                  <DeleteIcon />
                </Button>
              </div>
            );
          })}
        </div>
        {choices.length > 0 && (
          <div className="mt-1 grid border-t pt-1">
            {choices.map((item) => (
              <Button
                key={presetName(item)}
                className="min-w-0 justify-start"
                variant="ghost"
                onClick={() => update([...presets, item])}
              >
                <PlusIcon />
                <span className="truncate">Save {presetName(item)}</span>
              </Button>
            ))}
          </div>
        )}
        {error && (
          <span role="alert">Could not save presets on this device.</span>
        )}
      </PopoverContent>
    </Popover>
  );
};
