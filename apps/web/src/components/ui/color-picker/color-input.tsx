"use client";

import {
  type ChangeEvent,
  forwardRef,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  useState,
} from "react";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface ColorInputProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "onChange" | "prefix" | "size" | "value"
  > {
  align?: "center" | "left";
  label: string;
  max?: number;
  min?: number;
  onCommit: (value: string) => void;
  prefix?: ReactNode;
  value: string;
}

export const ColorInput = forwardRef<HTMLInputElement, ColorInputProps>(
  (
    {
      align = "left",
      className,
      label,
      max,
      min,
      onCommit,
      prefix,
      value,
      ...props
    },
    ref
  ) => {
    const [draft, setDraft] = useState(value);
    const [previousValue, setPreviousValue] = useState(value);

    if (previousValue !== value) {
      setPreviousValue(value);
      setDraft(value);
    }

    const commit = () => {
      let nextValue = draft;
      const numeric = Number.parseFloat(draft.replace("%", ""));
      if (!Number.isNaN(numeric) && (min !== undefined || max !== undefined)) {
        const nextNumber = Math.min(
          max ?? Number.POSITIVE_INFINITY,
          Math.max(min ?? Number.NEGATIVE_INFINITY, numeric)
        );
        nextValue = draft.endsWith("%")
          ? `${Math.round(nextNumber)}%`
          : String(nextNumber);
        setDraft(nextValue);
      }
      onCommit(nextValue);
    };

    const inputProps = {
      "aria-label": label,
      onBlur: commit,
      onChange: (event: ChangeEvent<HTMLInputElement>) =>
        setDraft(event.currentTarget.value),
      onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          setDraft(value);
          event.currentTarget.blur();
        }
      },
      value: draft,
      ...props,
    };

    return (
      <div className={cn("relative min-w-0 flex-1", className)}>
        <span className="sr-only">{label}</span>
        <Input
          className={cn(align === "center" && "text-center")}
          leading={prefix}
          nativeInput
          ref={ref}
          size="field"
          {...inputProps}
        />
      </div>
    );
  }
);

ColorInput.displayName = "ColorInput";

export function ChannelTooltip({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={<div />}>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function AlphaInput({
  onCommit,
  value,
}: {
  onCommit: (value: number) => void;
  value: number;
}) {
  return (
    <ChannelTooltip label="Alpha">
      <ColorInput
        align="center"
        inputMode="numeric"
        label="Alpha"
        max={100}
        min={0}
        onCommit={(input) => {
          const nextValue = Number.parseFloat(input.replace("%", ""));
          if (Number.isFinite(nextValue)) {
            onCommit(Math.round(nextValue));
          }
        }}
        value={`${value}%`}
      />
    </ChannelTooltip>
  );
}
