import {
  appendEffectRecipe,
  canExtrude,
  EFFECT_RECIPES,
  type EffectRecipe,
} from "@punchpress/engine";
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
  const selection = editor.getSelectionEffects();
  if (!selection.targetCount || selection.isMixed) {
    return null;
  }
  const id = editor.selectedNodeIds[0];
  const geometry = editor.getNodeRenderGeometry(id);
  const node = editor.getNode(id);
  if (!node) {
    return null;
  }
  const height =
    geometry?.paintBox?.height ??
    geometry?.bbox?.height ??
    editor.getNodeWorldBounds(id)?.height ??
    100;
  const available = MAX_EFFECTS - selection.effects.length;
  const allowDepth =
    canExtrude(editor) &&
    editor.selectedNodeIds.every((selectedId: string) => {
      const selectedNode = editor.getNode(selectedId);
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
        {EFFECT_RECIPES.map((recipe) => {
          const effects = appendEffectRecipe(selection.effects, recipe, height);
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
                const current = editor.getSelectionEffects();
                if (
                  !current.isMixed &&
                  editor.setEffects(
                    appendEffectRecipe(current.effects, recipe, height)
                  )
                ) {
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
