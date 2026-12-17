import type { EffectRecipe } from "@punchpress/engine";
import { MAX_EFFECTS } from "@punchpress/punch-schema";
import { useRef, useState } from "react";
import { PlusIcon } from "@/components/icons/editing";
import {
  BandedDepthIcon,
  ExtrudeIcon,
  GlowIcon,
  HardShadowIcon,
  RetroStackIcon,
  SoftShadowIcon,
} from "@/components/icons/effects";
import { Icon } from "@/components/icons/icon";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useEditor } from "../../../../editor-react/use-editor";
import { usePanelAnchor } from "../layer-row";
import { EffectSample } from "./effect-sample";

export const effectRecipeLabels: Record<EffectRecipe, string> = {
  hard: "Hard shadow",
  soft: "Soft shadow",
  retro: "Retro stack",
  glow: "Glow",
  extrude: "Extrude",
  bands: "Banded depth",
};

const recipeIcons = {
  hard: HardShadowIcon,
  soft: SoftShadowIcon,
  retro: RetroStackIcon,
  glow: GlowIcon,
  extrude: ExtrudeIcon,
  bands: BandedDepthIcon,
};

export const EffectPicker = ({
  disabled,
  scopeKey,
}: {
  disabled: boolean;
  scopeKey?: string;
}) => {
  const { anchor, setTrigger } = usePanelAnchor();
  const [open, setOpen] = useState(false);
  const openedByKeyboardRef = useRef(false);
  const popupRef = useRef<HTMLDivElement>(null);
  const [prevScopeKey, setPrevScopeKey] = useState(scopeKey);

  if (prevScopeKey !== scopeKey) {
    setPrevScopeKey(scopeKey);
    if (open) {
      openedByKeyboardRef.current = false;
      setOpen(false);
    }
  }

  if (!open) {
    return (
      <Button
        aria-expanded={false}
        aria-haspopup="dialog"
        aria-label="Add effect"
        className="shrink-0"
        disabled={disabled}
        onClick={(event) => {
          openedByKeyboardRef.current = event.detail === 0;
          setOpen(true);
        }}
        ref={setTrigger}
        render={undefined}
        size="icon-field"
        variant="ghost"
      >
        <Icon icon={PlusIcon} size={14} strokeWidth={1.8} />
      </Button>
    );
  }

  return (
    <Popover
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          openedByKeyboardRef.current = false;
        }
        setOpen(nextOpen);
      }}
      open
    >
      <PopoverTrigger
        disabled={disabled}
        ref={setTrigger}
        render={
          <Button
            aria-label="Add effect"
            className="shrink-0"
            disabled={disabled}
            render={undefined}
            size="icon-field"
            variant="ghost"
          />
        }
      >
        <Icon icon={PlusIcon} size={14} strokeWidth={1.8} />
      </PopoverTrigger>
      <PopoverContent
        align="center"
        alignOffset={0}
        anchor={anchor}
        className="max-h-(--available-height) w-80 overflow-y-auto p-3"
        initialFocus={(type) =>
          type === "keyboard" || openedByKeyboardRef.current || popupRef.current
        }
        ref={popupRef}
        side="left"
        sideOffset={8}
      >
        <RecipeGrid
          close={() => {
            openedByKeyboardRef.current = false;
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
};

const RecipeGrid = ({ close }: { close: () => void }) => {
  const editor = useEditor();
  const [preview, setPreview] = useState<EffectRecipe>("hard");
  const selection = editor.appearance.effects.getSelection();
  if (!selection.targetCount || selection.isMixed) {
    return null;
  }
  const id = editor.selection.ids[0];
  const geometry = editor.nodes.getRenderGeometry(id);
  const node = editor.nodes.get(id);
  if (!node) {
    return null;
  }
  const height =
    geometry?.paintBox?.height ??
    geometry?.bbox?.height ??
    editor.nodes.getWorldBounds(id)?.height ??
    100;
  const available = MAX_EFFECTS - selection.effects.length;
  const allowDepth =
    editor.appearance.effects.canExtrude() &&
    editor.selection.ids.every((selectedId: string) => {
      const selectedNode = editor.nodes.get(selectedId);
      return (
        selectedNode &&
        "appearance" in selectedNode &&
        selectedNode.appearance.fills.some(
          (fill: { enabled: boolean; opacity: number }) =>
            fill.enabled && fill.opacity > 0
        )
      );
    });
  const samples = editor.appearance.effects.previewRecipe([], preview, height);
  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <PopoverTitle className="font-semibold">Add effect</PopoverTitle>
        <span className="text-muted-foreground">
          {available} of {MAX_EFFECTS} available
        </span>
      </div>
      <div
        className={
          allowDepth ? "grid grid-cols-3 gap-1" : "grid grid-cols-2 gap-1"
        }
      >
        {editor.appearance.effects.getRecipes().map((recipe) => {
          const count = editor.appearance.effects.previewRecipe(
            [],
            recipe,
            height
          ).length;
          const isDepth = recipe === "extrude" || recipe === "bands";
          if (isDepth && !allowDepth) {
            return null;
          }
          const disabled = count > available;
          return (
            <Button
              aria-label={effectRecipeLabels[recipe]}
              className="h-auto min-w-0 flex-col gap-1.5 py-2"
              onPointerEnter={() => setPreview(recipe)}
              onFocus={() => setPreview(recipe)}
              disabled={disabled}
              key={recipe}
              onClick={() => {
                if (editor.appearance.effects.applyRecipe(recipe, height)) {
                  close();
                }
              }}
              render={undefined}
              size="field"
              title={
                disabled
                  ? "Requires two free effects"
                  : effectRecipeLabels[recipe]
              }
              variant="ghost"
            >
              <Icon
                icon={recipeIcons[recipe]}
                strokeWidth={1.65}
                className="size-6"
              />
              <span>{effectRecipeLabels[recipe]}</span>
            </Button>
          );
        })}
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-2 rounded-(--chrome-radius) bg-(--control-surface) p-2">
        <div className="min-w-0 ps-1 text-(length:--chrome-text)">
          {effectRecipeLabels[preview]}
          <div className="text-muted-foreground text-(length:--field-text)">
            {samples.length === 1 ? "1 effect" : "2 effects"}
          </div>
        </div>
        <div className="w-32">
          <EffectSample
            effects={samples}
            geometry={geometry}
            node={node}
            recipe={preview}
          />
        </div>
      </div>
    </>
  );
};
