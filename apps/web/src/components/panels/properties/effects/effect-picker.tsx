import type { EffectRecipe } from "@punchpress/engine";
import { MAX_EFFECTS } from "@punchpress/punch-schema";
import { useState } from "react";
import { PlusIcon } from "@/components/icons/editing";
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

export const EffectPicker = ({ disabled }: { disabled: boolean }) => {
  const { anchor, setTrigger } = usePanelAnchor();
  const [open, setOpen] = useState(false);
  return (
    <Popover onOpenChange={setOpen} open={open}>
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
        side="left"
        sideOffset={8}
      >
        <RecipeGrid close={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
};

const RecipeGrid = ({ close }: { close: () => void }) => {
  const editor = useEditor();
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
  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <PopoverTitle className="font-semibold">Add effect</PopoverTitle>
        <span className="text-muted-foreground">
          {available} of {MAX_EFFECTS} available
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {editor.appearance.effects.getRecipes().map((recipe) => {
          const effects = editor.appearance.effects.previewRecipe(
            selection.effects,
            recipe,
            height
          );
          const count = effects.length - selection.effects.length;
          const isDepth = recipe === "extrude" || recipe === "bands";
          if (isDepth && !allowDepth) {
            return null;
          }
          const disabled = count > available;
          return (
            <Button
              aria-label={effectRecipeLabels[recipe]}
              className="hover:bg-accent h-auto min-w-0 flex-col items-stretch gap-1 rounded-lg p-1 text-left text-xs"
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
              <EffectSample
                effects={effects.slice(-count)}
                geometry={geometry}
                node={node}
                recipe={recipe}
              />
              <span className="flex justify-between px-1 py-0.5">
                {effectRecipeLabels[recipe]}
                {count === 2 && (
                  <span className="text-muted-foreground">×2</span>
                )}
              </span>
            </Button>
          );
        })}
      </div>
    </>
  );
};
