"use client";

import { Popover } from "@base-ui/react/popover";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import {
  CHECKERBOARD_STYLE,
  formatColorWithOpacity,
  getHexDraftValue,
  getOpacityDraftValue,
  SWATCH_SIZE_CLASSES,
  selectInputText,
  TRIGGER_SIZE_CLASSES,
  trimHashPrefix,
} from "./color-picker-field-format";
import { useBlurOnOutsidePress } from "./use-blur-on-outside-press";

export interface ColorValueTriggerProps {
  hexDraftValue: string;
  onChange: (value: string) => void;
  opacityDraftValue: string;
  placeholder?: string;
  setHexDraftValue: (value: string) => void;
  setOpacityDraftValue: (value: string) => void;
  size: "field";
  value?: string | null;
}

export const ColorValueTrigger = ({
  hexDraftValue,
  onChange,
  opacityDraftValue,
  placeholder,
  setHexDraftValue,
  setOpacityDraftValue,
  size,
  value,
}: ColorValueTriggerProps) => {
  const hexInputRef = useRef<HTMLInputElement>(null);
  const opacityInputRef = useRef<HTMLInputElement>(null);
  useBlurOnOutsidePress(hexInputRef);
  useBlurOnOutsidePress(opacityInputRef);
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

  const handleTextInputPointerDown = (
    event: ReactPointerEvent<HTMLInputElement>
  ) => {
    event.stopPropagation();
  };

  const handleTextInputClick = (event: ReactMouseEvent<HTMLInputElement>) => {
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
