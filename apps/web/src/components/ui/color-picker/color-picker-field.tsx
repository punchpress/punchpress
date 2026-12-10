"use client";

import { Popover } from "@base-ui/react/popover";
import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { useContainer } from "@/embed/container-context";
import { cn } from "@/lib/utils";
import { PopoverContent } from "../popover";
import { expireClickGuard } from "../select";
import { ColorPicker } from "./color-picker";
import { formatStorageValue, parseColorValue } from "./color-picker-value";
import { useBlurOnOutsidePress } from "./use-blur-on-outside-press";

interface ColorPickerFieldProps {
  className?: string;
  onChange: (value: string) => void;
  onInteractionEnd?: () => void;
  onInteractionStart?: () => void;
  placeholder?: string;
  size?: "field";
  stateKey?: string;
  value?: string | null;
}

interface ColorPickerOpenEntry {
  open: boolean;
  resetTimeoutId: number | null;
}

// Open state outlives remounts of the field (selection changes), per editor.
const colorPickerOpenStateByEditor = new WeakMap<
  object,
  Map<string, ColorPickerOpenEntry>
>();

const getColorPickerOpenEntry = (editor: object, stateKey: string) => {
  let editorState = colorPickerOpenStateByEditor.get(editor);

  if (!editorState) {
    editorState = new Map();
    colorPickerOpenStateByEditor.set(editor, editorState);
  }

  let entry = editorState.get(stateKey);

  if (!entry) {
    entry = {
      open: false,
      resetTimeoutId: null,
    };
    editorState.set(stateKey, entry);
  }

  return entry;
};

const CHECKERBOARD_STYLE = {
  backgroundColor: "var(--color-white)",
  backgroundImage:
    "conic-gradient(var(--color-neutral-200) 0 25%, var(--color-white) 0 50%, var(--color-neutral-200) 0 75%, var(--color-white) 0)",
  backgroundSize: "8px 8px",
} as const;

// `field` follows the density tokens in global.css.
const TRIGGER_SIZE_CLASSES = {
  field:
    "text-(length:--field-text) h-(--field-height) rounded-(--field-radius) ps-[calc((var(--field-height)-var(--field-swatch))/2-1px)]",
};
const SWATCH_SIZE_CLASSES = {
  field: "size-(--field-swatch) rounded-(--field-swatch-radius)",
};

const HASH_PREFIX_REGEX = /^#/;

const clampPercent = (value: number) => Math.max(0, Math.min(100, value));

const to2Hex = (value: number) =>
  Math.round(Math.max(0, Math.min(255, value)))
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();

const trimHashPrefix = (input: string) => input.replace(HASH_PREFIX_REGEX, "");

const getHexDraftValue = (input: string | null | undefined) => {
  const parsed = parseColorValue(input);

  if (!parsed) {
    return trimHashPrefix(input ?? "");
  }

  return `${to2Hex(parsed.r)}${to2Hex(parsed.g)}${to2Hex(parsed.b)}`;
};

const getOpacityDraftValue = (input: string | null | undefined) => {
  const parsed = parseColorValue(input);

  if (!parsed) {
    return "100";
  }

  return String(Math.round(parsed.a * 100));
};

const formatColorWithOpacity = (colorInput: string, opacityInput: string) => {
  const parsed = parseColorValue(colorInput);
  const opacity = clampPercent(Number.parseFloat(opacityInput));

  if (!(parsed && Number.isFinite(opacity))) {
    return null;
  }

  return formatStorageValue({
    ...parsed,
    a: opacity / 100,
  });
};

const selectInputText = (event) => {
  event.currentTarget.select();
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
  const container = useContainer();
  const openStateEntry = getColorPickerOpenEntry(editor, stateKey);
  const fieldRef = useRef<HTMLDivElement>(null);
  const isPopupDismissSuppressedRef = useRef(false);
  const popupRef = useRef<HTMLDivElement>(null);
  const popupDismissSuppressionTimeoutRef = useRef<number | null>(null);
  const historyMarkRef = useRef<unknown>(null);
  const selectionBeforePopupInteractionRef = useRef<string[]>([]);
  const [hexDraftValue, setHexDraftValue] = useState(getHexDraftValue(value));
  const [opacityDraftValue, setOpacityDraftValue] = useState(
    getOpacityDraftValue(value)
  );
  const [open, setOpenState] = useState(openStateEntry.open);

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

  const handlePopupPointerDownCapture = () => {
    if (typeof window === "undefined") {
      return;
    }

    if (popupDismissSuppressionTimeoutRef.current !== null) {
      window.clearTimeout(popupDismissSuppressionTimeoutRef.current);
    }

    isPopupDismissSuppressedRef.current = true;
    selectionBeforePopupInteractionRef.current = [...editor.selectedNodeIds];

    const handleSuppressedPointerUp = (pointerEvent: PointerEvent) => {
      if (
        pointerEvent.target instanceof Node &&
        popupRef.current?.contains(pointerEvent.target)
      ) {
        document.removeEventListener(
          "pointerup",
          handleSuppressedPointerUp,
          true
        );
        return;
      }

      pointerEvent.preventDefault();
      pointerEvent.stopPropagation();
      pointerEvent.stopImmediatePropagation();
      document.removeEventListener(
        "pointerup",
        handleSuppressedPointerUp,
        true
      );
    };

    document.addEventListener("pointerup", handleSuppressedPointerUp, true);

    const handlePointerInteractionEnd = () => {
      const handleSuppressedClick = (clickEvent: MouseEvent) => {
        if (
          clickEvent.target instanceof Node &&
          popupRef.current?.contains(clickEvent.target)
        ) {
          document.removeEventListener("click", handleSuppressedClick, true);
          return;
        }

        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        clickEvent.stopImmediatePropagation();
        document.removeEventListener("click", handleSuppressedClick, true);
      };

      document.addEventListener("click", handleSuppressedClick, true);
      window.setTimeout(() => {
        if (
          editor.selectedNodeIds.length === 0 &&
          selectionBeforePopupInteractionRef.current.length > 0
        ) {
          editor.setSelectedNodes(selectionBeforePopupInteractionRef.current);
        }
      }, 0);
      popupDismissSuppressionTimeoutRef.current = window.setTimeout(() => {
        isPopupDismissSuppressedRef.current = false;
        popupDismissSuppressionTimeoutRef.current = null;
      }, 120);
      expireClickGuard(handleSuppressedClick);
      window.removeEventListener(
        "pointercancel",
        handlePointerInteractionEnd,
        true
      );
      window.removeEventListener(
        "pointerup",
        handlePointerInteractionEnd,
        true
      );
    };

    window.addEventListener("pointercancel", handlePointerInteractionEnd, true);
    window.addEventListener("pointerup", handlePointerInteractionEnd, true);
  };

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

const ColorValueTrigger = ({
  hexDraftValue,
  onChange,
  opacityDraftValue,
  placeholder,
  setHexDraftValue,
  setOpacityDraftValue,
  size,
  value,
}: {
  hexDraftValue: string;
  onChange: (value: string) => void;
  opacityDraftValue: string;
  placeholder?: string;
  setHexDraftValue: (value: string) => void;
  setOpacityDraftValue: (value: string) => void;
  size: "field";
  value?: string | null;
}) => {
  const hexInputRef = useRef<HTMLInputElement>(null);
  const opacityInputRef = useRef<HTMLInputElement>(null);
  useBlurOnOutsidePress(hexInputRef);
  useBlurOnOutsidePress(opacityInputRef);
  // Escape blurs to leave the field; the blur must not commit the discarded
  // draft, which is still the input's DOM value at that moment.
  const discardDraftOnBlurRef = useRef(false);
  const shouldDiscardDraftOnBlur = () => {
    const shouldDiscard = discardDraftOnBlurRef.current;
    discardDraftOnBlurRef.current = false;
    return shouldDiscard;
  };

  const commitHexDraft = (nextHex: string, nextOpacity = opacityDraftValue) => {
    const normalizedValue = formatColorWithOpacity(nextHex, nextOpacity);

    if (!normalizedValue) {
      setHexDraftValue(getHexDraftValue(value));
      return;
    }

    setHexDraftValue(getHexDraftValue(normalizedValue));
    setOpacityDraftValue(getOpacityDraftValue(normalizedValue));
    onChange(normalizedValue);
  };

  const commitOpacityDraft = (nextOpacity: string, nextHex = hexDraftValue) => {
    const normalizedValue = formatColorWithOpacity(nextHex, nextOpacity);

    if (!normalizedValue) {
      setOpacityDraftValue(getOpacityDraftValue(value));
      return;
    }

    setHexDraftValue(getHexDraftValue(normalizedValue));
    setOpacityDraftValue(getOpacityDraftValue(normalizedValue));
    onChange(normalizedValue);
  };

  const handleTextInputPointerDown = (event) => {
    event.stopPropagation();
  };

  const handleTextInputClick = (event) => {
    event.stopPropagation();
  };

  return (
    <Popover.Trigger
      className={cn(
        "relative inline-flex min-w-0 flex-1 cursor-pointer items-center border border-[var(--control-border)] bg-[var(--control-surface)] text-foreground outline-none hover:border-[var(--control-border-hover)] hover:bg-[var(--control-surface-hover)] focus-visible:border-[var(--control-border-focus)] data-popup-open:border-[var(--control-border-focus)]",
        TRIGGER_SIZE_CLASSES[size]
      )}
      data-slot="color-picker-trigger"
      nativeButton={false}
      render={<div />}
    >
      <span
        className={cn(
          "relative -ms-px shrink-0 overflow-hidden shadow-[0_0_0_1px_rgb(0_0_0_/_0.12)] dark:shadow-[0_0_0_1px_rgb(255_255_255_/_0.14)]",
          SWATCH_SIZE_CLASSES[size]
        )}
      >
        <span className="absolute inset-0" style={CHECKERBOARD_STYLE} />
        <span
          className="absolute inset-0"
          style={{
            backgroundColor: value ?? "transparent",
          }}
        />
      </span>
      <input
        aria-label="Hex color"
        className="ms-2 min-w-0 flex-1 cursor-text bg-transparent p-0 outline-none"
        onBlur={(event) => {
          if (!shouldDiscardDraftOnBlur()) {
            commitHexDraft(event.currentTarget.value);
          }
        }}
        onChange={(event) => {
          const nextHex = trimHashPrefix(event.currentTarget.value);
          setHexDraftValue(nextHex);
        }}
        onClick={handleTextInputClick}
        onFocus={selectInputText}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            discardDraftOnBlurRef.current = true;
            setHexDraftValue(getHexDraftValue(value));
            event.currentTarget.blur();
          }
        }}
        onPointerDown={handleTextInputPointerDown}
        placeholder={placeholder}
        ref={hexInputRef}
        spellCheck={false}
        value={hexDraftValue}
      />
      <span
        aria-hidden="true"
        className="ms-2 w-px self-stretch bg-[var(--control-border-hover)]"
      />
      <span className="flex shrink-0 items-center gap-1 px-2">
        <input
          aria-label="Color opacity"
          className="w-[3ch] cursor-text bg-transparent p-0 text-right tabular-nums outline-none"
          inputMode="numeric"
          onBlur={(event) => {
            if (!shouldDiscardDraftOnBlur()) {
              commitOpacityDraft(event.currentTarget.value);
            }
          }}
          onChange={(event) => {
            const nextOpacity = event.currentTarget.value.replace("%", "");
            setOpacityDraftValue(nextOpacity);

            const normalizedValue = formatColorWithOpacity(
              hexDraftValue,
              nextOpacity
            );
            if (normalizedValue) {
              onChange(normalizedValue);
            }
          }}
          onClick={handleTextInputClick}
          onFocus={selectInputText}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            } else if (event.key === "Escape") {
              discardDraftOnBlurRef.current = true;
              setOpacityDraftValue(getOpacityDraftValue(value));
              event.currentTarget.blur();
            }
          }}
          onPointerDown={handleTextInputPointerDown}
          ref={opacityInputRef}
          value={opacityDraftValue}
        />
        <span className="select-none text-muted-foreground">%</span>
      </span>
    </Popover.Trigger>
  );
};

export { ColorPickerField };
