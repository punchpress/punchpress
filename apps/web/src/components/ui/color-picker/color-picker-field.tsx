"use client";

import { Popover } from "@base-ui/react/popover";
import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { useContainer } from "@/embed/container-context";
import { cn } from "@/lib/utils";
import { PopoverContent } from "../popover";
import { ColorPicker } from "./color-picker";
import {
  getHexDraftValue,
  getOpacityDraftValue,
} from "./color-picker-field-format";
import {
  type ColorPickerFieldProps,
  getColorPickerOpenEntry,
} from "./color-picker-open-state";
import { formatStorageValue } from "./color-picker-value";
import { ColorValueTrigger } from "./color-value-trigger";
import { useColorPickerPopupGuard } from "./use-color-picker-popup-guard";

const ColorPickerField = ({
  className,
  onChange,
  onInteractionEnd,
  onInteractionStart,
  placeholder,
  size = "field",
  stateKey = "default",
  value,
}: ColorPickerFieldProps) => {
  const editor = useEditor();
  const container = useContainer();
  const openStateEntry = getColorPickerOpenEntry(editor, stateKey);
  const fieldRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const historyMarkRef = useRef<string | null>(null);
  const [hexDraftValue, setHexDraftValue] = useState(getHexDraftValue(value));
  const [opacityDraftValue, setOpacityDraftValue] = useState(
    getOpacityDraftValue(value)
  );
  const [open, setOpenState] = useState(openStateEntry.open);

  const { handlePopupPointerDownCapture, isPopupDismissSuppressedRef } =
    useColorPickerPopupGuard(editor, popupRef);

  const beginHistoryStep = useCallback(() => {
    if (historyMarkRef.current) {
      return;
    }

    historyMarkRef.current = editor.markHistoryStep("change color");
    onInteractionStart?.();
  }, [editor, onInteractionStart]);

  const commitHistoryStep = useCallback(() => {
    if (!historyMarkRef.current) {
      return;
    }

    onInteractionEnd?.();
    editor.commitHistoryStep(historyMarkRef.current);
    historyMarkRef.current = null;
  }, [editor, onInteractionEnd]);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        beginHistoryStep();
      } else {
        commitHistoryStep();
      }

      openStateEntry.open = nextOpen;
      setOpenState(nextOpen);
    },
    [beginHistoryStep, commitHistoryStep, openStateEntry]
  );

  useEffect(() => {
    setHexDraftValue(getHexDraftValue(value));
    setOpacityDraftValue(getOpacityDraftValue(value));
  }, [value]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    if (openStateEntry.resetTimeoutId !== null) {
      window.clearTimeout(openStateEntry.resetTimeoutId);
      openStateEntry.resetTimeoutId = null;
    }

    return () => {
      commitHistoryStep();

      openStateEntry.resetTimeoutId = window.setTimeout(() => {
        openStateEntry.open = false;
        openStateEntry.resetTimeoutId = null;
      }, 0);
    };
  }, [commitHistoryStep, openStateEntry]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) {
        return;
      }

      if (
        popupRef.current?.contains(event.target) ||
        fieldRef.current?.contains(event.target)
      ) {
        return;
      }

      if (!event.composedPath().includes(container)) {
        setOpen(false);
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [container, open, setOpen]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousState = container.dataset.colorPickerOpen;

    container.dataset.colorPickerOpen = "true";

    return () => {
      if (previousState) {
        container.dataset.colorPickerOpen = previousState;
      } else {
        delete container.dataset.colorPickerOpen;
      }
    };
  }, [container, open]);

  return (
    <div
      className={cn("flex min-w-0 items-center gap-2", className)}
      ref={fieldRef}
    >
      <Popover.Root
        modal
        onOpenChange={(nextOpen) => {
          if (!nextOpen && isPopupDismissSuppressedRef.current) {
            return;
          }

          setOpen(nextOpen);
        }}
        open={open}
      >
        <ColorValueTrigger
          hexDraftValue={hexDraftValue}
          onChange={onChange}
          opacityDraftValue={opacityDraftValue}
          placeholder={placeholder}
          setHexDraftValue={setHexDraftValue}
          setOpacityDraftValue={setOpacityDraftValue}
          size={size}
          value={value}
        />
        <PopoverContent
          align="start"
          initialFocus={false}
          onPointerDownCapture={handlePopupPointerDownCapture}
          ref={popupRef}
          sideOffset={6}
        >
          <ColorPicker
            defaultValue="#ffffff"
            onValueChange={(_, parsed) => onChange(formatStorageValue(parsed))}
            value={value}
          />
        </PopoverContent>
      </Popover.Root>
    </div>
  );
};

export { ColorPickerField };
