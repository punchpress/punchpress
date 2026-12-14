import { useState } from "react";
import pages from "@/assets/new-file.webp";
import { MinusIcon, PlusIcon, SwapIcon } from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PresetField } from "./new-file-preset-field";
import {
  backgrounds,
  BLANK,
  CUSTOM,
  type Background,
  type FileSetup,
  layoutArtboards,
  MAX_COUNT,
  MAX_SIZE,
  readFileSetup,
  rememberFileSetup,
} from "./new-file-presets";
import type { NewFileTabRequest } from "./workspace-context";
import "./new-file.css";

interface NewFileDialogProps {
  onCreate: (request: NewFileTabRequest) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

const Preview = ({
  artboards,
  setup,
}: {
  artboards: ReturnType<typeof layoutArtboards>;
  setup: FileSetup;
}) => {
  const blank = setup.preset === BLANK;
  const width = Math.max(1, ...artboards.map((board) => board.x + board.width));
  const height = Math.max(
    1,
    ...artboards.map((board) => board.y + board.height)
  );
  const ratio = width / height;
  return (
    <div className="new-file-preview">
      <div className="new-file-fit">
        {blank && (
          <span aria-hidden="true" className="text-muted-foreground text-5xl">
            ∞
          </span>
        )}
        {artboards.length > 0 && (
          <div
            className="new-file-bounds"
            style={{
              width: "min(100cqw, " + 100 * ratio + "cqh)",
              height: "min(100cqh, " + 100 / ratio + "cqw)",
            }}
          >
            {artboards.map((board) => (
              <div
                key={board.name}
                className="new-file-paper"
                data-transparent={board.background === null}
                style={{
                  backgroundColor: board.background ?? undefined,
                  left: (board.x / width) * 100 + "%",
                  top: (board.y / height) * 100 + "%",
                  width: (board.width / width) * 100 + "%",
                  height: (board.height / height) * 100 + "%",
                }}
              />
            ))}
            <i />
            <i />
            <i />
            <i />
          </div>
        )}
      </div>
      <span className="new-file-size" aria-live="polite">
        {blank ? (
          "Blank Canvas"
        ) : artboards.length ? (
          <>
            {setup.count > 1 && setup.count + " × "}
            {setup.width} × {setup.height} px
          </>
        ) : (
          "Enter valid dimensions"
        )}
      </span>
    </div>
  );
};

const FileForm = ({
  onCreate,
  onOpenChange,
}: Omit<NewFileDialogProps, "open">) => {
  const [setup, change] = useState(readFileSetup);
  const [name, setName] = useState("");
  const { width, height, count, background } = setup;
  const artboards = layoutArtboards(setup);
  const blank = setup.preset === BLANK;
  const dimension = (field: "width" | "height", label: string) => (
    <label className="grid min-w-0 gap-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="relative">
        <Input
          nativeInput
          type="number"
          className="pe-5"
          aria-label={label}
          required
          min={1}
          max={MAX_SIZE}
          value={setup[field] || ""}
          onChange={(event) =>
            change({
              ...setup,
              preset: CUSTOM,
              [field]: event.currentTarget.valueAsNumber || 0,
            })
          }
        />
        <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-2 flex items-center text-[11px]">
          px
        </span>
      </span>
    </label>
  );
  return (
    <form
      className="new-file-setup"
      onSubmit={(event) => {
        event.preventDefault();
        if (!blank && !artboards.length) return;
        rememberFileSetup(setup);
        onCreate({ baseName: name.trim(), artboards });
      }}
    >
      <Preview setup={setup} artboards={artboards} />
      <div className="flex min-w-0 flex-col gap-3 p-(--dialog-pad)">
        <DialogTitle className="flex items-center gap-2">
          <img alt="" className="size-6" src={pages} />
          New File
        </DialogTitle>
        <label className="grid gap-1">
          <span className="text-muted-foreground">File name</span>
          <Input
            nativeInput
            placeholder="Untitled"
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <PresetField setup={setup} change={change} />
        {!blank && (
          <>
            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1">
              {dimension("width", "Width")}
              <Button
                aria-label="Swap width and height"
                type="button"
                size="icon-field"
                variant="ghost"
                onClick={() => {
                  if (width !== height)
                    change({
                      ...setup,
                      width: height,
                      height: width,
                      preset: CUSTOM,
                    });
                }}
              >
                <SwapIcon />
              </Button>
              {dimension("height", "Height")}
            </div>
            <div className="flex items-center justify-between border-t pt-3">
              Artboards
              <div className="flex items-center rounded-(--chrome-radius) border">
                <Button
                  aria-label="Remove artboard"
                  type="button"
                  variant="ghost"
                  size="icon-field"
                  disabled={count <= 1}
                  onClick={() => change({ ...setup, count: count - 1 })}
                >
                  <MinusIcon />
                </Button>
                <output className="w-10 text-center tabular-nums">
                  {count}
                </output>
                <Button
                  aria-label="Add artboard"
                  type="button"
                  variant="ghost"
                  size="icon-field"
                  disabled={count >= MAX_COUNT}
                  onClick={() => change({ ...setup, count: count + 1 })}
                >
                  <PlusIcon />
                </Button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              Background
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground me-1 text-[11px]">
                  {background}
                </span>
                {(Object.keys(backgrounds) as Background[]).map((color) => (
                  <button
                    key={color}
                    type="button"
                    title={color}
                    aria-label={color}
                    aria-pressed={background === color}
                    className="new-file-swatch"
                    data-transparent={color === "Transparent"}
                    style={{ backgroundColor: backgrounds[color] ?? undefined }}
                    onClick={() => change({ ...setup, background: color })}
                  />
                ))}
              </div>
            </div>
          </>
        )}
        <div className="mt-auto flex justify-end gap-2 pt-2">
          <Button
            size="chrome"
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            size="chrome"
            type="submit"
            disabled={!blank && !artboards.length}
          >
            Create{" "}
            <span aria-hidden="true" className="opacity-70">
              ↵
            </span>
          </Button>
        </div>
      </div>
    </form>
  );
};

export const NewFileDialog = ({
  open,
  onCreate,
  onOpenChange,
}: NewFileDialogProps) => (
  <Dialog modal open={open} onOpenChange={onOpenChange}>
    <DialogPopup
      className="max-w-[610px] overflow-auto"
      showCloseButton={false}
      bottomStickOnMobile={false}
      viewportClassName="grid-rows-[1fr_auto_1fr] backdrop-blur-[3.5px]"
      variant="prompt"
    >
      <FileForm onCreate={onCreate} onOpenChange={onOpenChange} />
    </DialogPopup>
  </Dialog>
);
