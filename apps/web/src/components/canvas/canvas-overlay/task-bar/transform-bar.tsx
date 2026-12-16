import { useState } from "react";
import {
  CheckIcon,
  OriginIcon,
  QuarterTurnIcon,
} from "@/components/icons/editing";
import { ActionHint } from "@/components/pixel-selection/action-hint";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Toolbar, ToolbarSeparator } from "@/components/ui/toolbar";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { feedback } from "@/sound/interface-audio";

export const TransformBar = () => {
  const { edit } = useEditor().pixelSelection;
  return (
    <Toolbar aria-label="Transform actions">
      <OriginPicker />
      {[-90, 90].map((angle) => {
        const label = angle > 0 ? "Rotate right 90°" : "Rotate left 90°";
        return (
          <ActionHint key={angle} label={label}>
            <Button
              size="icon-toolbar"
              variant="ghost"
              aria-label={label}
              onClick={() => {
                edit.setValue(
                  "angle",
                  ((edit.values?.angle ?? 0) + angle) % 360
                );
                feedback("click");
              }}
            >
              <QuarterTurnIcon
                className={angle < 0 ? "-scale-x-100" : undefined}
                strokeWidth={1.7}
              />
            </Button>
          </ActionHint>
        );
      })}
      <ToolbarSeparator />
      <ActionHint label="Cancel transform" shortcut="Esc">
        <Button size="toolbar" variant="ghost" onClick={() => edit.cancel()}>
          Cancel
        </Button>
      </ActionHint>
      <ActionHint label="Apply transform" shortcut="Enter">
        <Button size="toolbar" onClick={() => edit.commit()}>
          <CheckIcon /> Apply
        </Button>
      </ActionHint>
    </Toolbar>
  );
};

const positions = [
  "Top left",
  "Top center",
  "Top right",
  "Middle left",
  "Center",
  "Middle right",
  "Bottom left",
  "Bottom center",
  "Bottom right",
];
const OriginPicker = () => {
  const [open, setOpen] = useState(false);
  const { edit } = useEditor().pixelSelection;
  const selected = useEditorSurfaceValue(
    (e) => e.pixelSelection.edit.originIndex
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            aria-label="Transform origin"
            size="icon-toolbar"
            variant="ghost"
            title="Transform origin"
          />
        }
      >
        <OriginIcon strokeWidth={1.7} />
      </PopoverTrigger>
      <PopoverContent
        side="left"
        align="center"
        sideOffset={12}
        className="p-1"
      >
        <PopoverTitle className="sr-only">Transform origin</PopoverTitle>
        <div className="before:border-foreground/30 relative grid grid-cols-3 before:pointer-events-none before:absolute before:inset-3 before:rounded-sm before:border">
          {positions.map((name, i) => (
            <Button
              key={name}
              aria-label={name}
              title={name}
              size="icon-chrome"
              variant="ghost"
              aria-pressed={selected === i}
              onClick={() => {
                edit.setOrigin(i);
                feedback("click");
                setOpen(false);
              }}
            >
              <span
                className={
                  selected === i
                    ? "bg-info ring-info/20 size-2.5 rounded-full ring-4"
                    : "bg-popover border-foreground/60 size-2 rounded-full border"
                }
              />
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};
