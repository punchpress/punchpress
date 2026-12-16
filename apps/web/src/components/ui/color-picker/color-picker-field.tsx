"use client";

import { Popover } from "@base-ui/react/popover";
import type { Editor } from "@punchpress/engine";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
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

interface OpenColorPickerPopoverProps {
  beginHistoryStep: () => void;
  commitHistoryStep: () => void;
  editor: Editor;
  fieldRef: RefObject<HTMLDivElement | null>;
  onChange: (value: string) => void;
  openStateEntry: ReturnType<typeof getColorPickerOpenEntry>;
  setOpen: (nextOpen: boolean) => void;
  triggerRef: RefObject<HTMLDivElement | null>;
  value?: string | null;
}

const OpenColorPickerPopover = ({
  beginHistoryStep,
  commitHistoryStep,
  editor,
  fieldRef,
  onChange,
  openStateEntry,
  setOpen,
  triggerRef,
  value,
}: OpenColorPickerPopoverProps) => {
  const container = useContainer();
  const popupRef = useRef<HTMLDivElement>(null);
  const { handlePopupPointerDownCapture, isPopupDismissSuppressedRef } =
    useColorPickerPopupGuard(editor, popupRef);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    if (openStateEntry.resetTimeoutId !== null) {
      window.clearTimeout(openStateEntry.resetTimeoutId);
      openStateEntry.resetTimeoutId = null;
    }

    beginHistoryStep();

    return () => {
      commitHistoryStep();

      openStateEntry.resetTimeoutId = window.setTimeout(() => {
        openStateEntry.open = false;
        openStateEntry.resetTimeoutId = null;
      }, 0);
    };
  }, [beginHistoryStep, commitHistoryStep, openStateEntry]);

  useEffect(() => {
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
  }, [container, fieldRef, setOpen]);

  useEffect(() => {
    const previousState = container.dataset.colorPickerOpen;

    container.dataset.colorPickerOpen = "true";

    return () => {
      if (previousState) {
        container.dataset.colorPickerOpen = previousState;
      } else {
        delete container.dataset.colorPickerOpen;
      }
    };
  }, [container]);

  return (
    <Popover.Root
      modal
      onOpenChange={(nextOpen, eventDetails) => {
        if (!nextOpen) {
          if (isPopupDismissSuppressedRef.current) {
            return;
          }

          const target = eventDetails.event?.target;

          if (target instanceof Node && fieldRef.current?.contains(target)) {
            return;
          }
        }

        setOpen(nextOpen);
      }}
      open
    >
      <PopoverContent
        align="start"
        anchor={triggerRef}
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
  );
};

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
  const openStateEntry = getColorPickerOpenEntry(editor, stateKey);
  const fieldRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const historyMarkRef = useRef<string | null>(null);
  const [prevStateKey, setPrevStateKey] = useState(stateKey);
  const [prevValue, setPrevValue] = useState(value);
  const [hexDraftValue, setHexDraftValue] = useState(() =>
    getHexDraftValue(value)
  );
  const [opacityDraftValue, setOpacityDraftValue] = useState(() =>
    getOpacityDraftValue(value)
  );
  const [open, setOpenState] = useState(openStateEntry.open);

  if (prevStateKey !== stateKey) {
    setPrevStateKey(stateKey);
    if (open !== openStateEntry.open) {
      setOpenState(openStateEntry.open);
    }
  }

  if (prevValue !== value) {
    setPrevValue(value);
    setHexDraftValue(getHexDraftValue(value));
    setOpacityDraftValue(getOpacityDraftValue(value));
  }

  const beginHistoryStep = useCallback(() => {
    if (historyMarkRef.current) {
      return;
    }

    historyMarkRef.current = editor.history.mark("change color");
    onInteractionStart?.();
  }, [editor, onInteractionStart]);

  const commitHistoryStep = useCallback(() => {
    if (!historyMarkRef.current) {
      return;
    }

    onInteractionEnd?.();
    editor.history.commit(historyMarkRef.current);
    historyMarkRef.current = null;
  }, [editor, onInteractionEnd]);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        commitHistoryStep();
      }

      openStateEntry.open = nextOpen;
      setOpenState(nextOpen);
    },
    [commitHistoryStep, openStateEntry]
  );

  const handleToggleOpen = useCallback(() => {
    setOpen(!open);
  }, [open, setOpen]);

  return (
    <div
      className={cn("flex min-w-0 items-center gap-2", className)}
      ref={fieldRef}
    >
      <ColorValueTrigger
        hexDraftValue={hexDraftValue}
        onChange={onChange}
        onToggleOpen={handleToggleOpen}
        opacityDraftValue={opacityDraftValue}
        open={open}
        placeholder={placeholder}
        setHexDraftValue={setHexDraftValue}
        setOpacityDraftValue={setOpacityDraftValue}
        size={size}
        triggerRef={triggerRef}
        value={value}
      />
      {open ? (
        <OpenColorPickerPopover
          beginHistoryStep={beginHistoryStep}
          commitHistoryStep={commitHistoryStep}
          editor={editor}
          fieldRef={fieldRef}
          key={stateKey}
          onChange={onChange}
          openStateEntry={openStateEntry}
          setOpen={setOpen}
          triggerRef={triggerRef}
          value={value}
        />
      ) : null}
    </div>
  );
};

export { ColorPickerField };
