import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { useState } from "react";
import { ColorPickerField } from "@/components/ui/color-picker/color-picker-field";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { FieldLabelsProvider, useFieldLabels } from "./field-layout";
import { SECTION_ICONS, useSectionLook } from "./section-look";

const LABEL_CLASS =
  "select-none truncate text-(length:--field-label-text) text-sidebar-foreground/72 leading-normal sm:text-(length:--field-label-text) sm:leading-normal";
const LABELED_GRID =
  "grid grid-cols-[var(--field-label-width)_minmax(0,1fr)] items-center";

// One inspector section: a collapsible header with an optional actions slot
// (add buttons), then rows. The surrounding section look decides whether
// sections divide with hairlines, sit in their own cards, or nest quietly.
export const Section = ({
  actions,
  children,
  className,
  defaultOpen = true,
  title,
  ...props
}: {
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  defaultOpen?: boolean;
  title?: string;
} & React.ComponentProps<"section">) => {
  const [isOpen, setOpen] = useState(defaultOpen);
  const look = useSectionLook();
  const icon = look === "card" && title ? SECTION_ICONS[title] : null;

  return (
    <section
      className={cn(SECTION_CLASS_BY_LOOK[look], className)}
      data-look={look}
      {...props}
    >
      {title ? (
        <div className="flex min-h-(--section-header-height) items-center justify-between gap-2">
          <h3 className={cn("min-w-0", SECTION_TITLE_CLASS_BY_LOOK[look])}>
            <button
              aria-expanded={isOpen}
              className="group/section-title -ms-1 flex cursor-pointer items-center gap-1 rounded-sm ps-1 pe-1.5 outline-none [text-transform:inherit] hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
              onClick={() => setOpen(!isOpen)}
              type="button"
            >
              {icon ? (
                <HugeiconsIcon
                  className="text-muted-foreground"
                  icon={icon}
                  size={14}
                  strokeWidth={1.7}
                />
              ) : null}
              {title}
              <HugeiconsIcon
                className={cn(
                  "opacity-60",
                  look === "card" &&
                    "opacity-0 group-hover/section-title:opacity-60",
                  !isOpen && "-rotate-90 opacity-60"
                )}
                icon={ArrowDown01Icon}
                size={12}
                strokeWidth={2}
              />
            </button>
          </h3>
          {actions ? (
            <div className="flex items-center gap-0.5">{actions}</div>
          ) : null}
        </div>
      ) : null}
      {isOpen || !title ? (
        // An empty body collapses so a header-only section stays evenly padded.
        <div
          className={cn(
            "grid gap-(--field-gap) empty:hidden",
            title && "mt-(--section-title-gap)"
          )}
        >
          {children}
        </div>
      ) : null}
    </section>
  );
};

const SECTION_CLASS_BY_LOOK = {
  card: "rounded-(--section-card-radius) border border-(--pane-border) bg-(--pane-surface) px-(--panel-px) py-2 shadow-(--pane-shadow)",
  divided:
    "border-border border-t py-(--section-py) first:border-t-0 first:pt-0 last:pb-0",
};

const SECTION_TITLE_CLASS_BY_LOOK = {
  card: "text-(length:--chrome-text) font-medium text-foreground",
  divided:
    "text-(length:--section-title-text) font-semibold text-(--section-title-color) tracking-(--section-title-tracking) [text-transform:var(--section-title-case)]",
};

// A labeled control. Left labels sit in a fixed column; inline labels draw
// inside scrub and text fields (their value or text clears the label) and
// stay hidden for self-describing controls like selects and swatches.
export const FieldRow = ({
  children,
  className,
  label,
  labelClassName,
}: {
  children: React.ReactNode;
  className?: string;
  label: string;
  labelClassName?: string;
}) => {
  const labels = useFieldLabels();

  if (labels === "inline") {
    return (
      <div
        className={cn("group/field relative min-w-0", className)}
        data-slot="field-row"
        style={
          {
            "--field-label-inset": `calc(${label.length}ch + 0.375rem)`,
          } as React.CSSProperties
        }
      >
        <Label className="text-(length:--field-text) sm:text-(length:--field-text) pointer-events-none absolute inset-y-0 start-[calc(var(--field-px)+1px)] z-20 hidden select-none font-normal text-muted-foreground group-has-[[data-slot=input]]/field:flex group-has-[[data-slot=scrub-slider]]/field:flex">
          {label}
        </Label>
        {children}
      </div>
    );
  }

  return (
    <div className={cn(LABELED_GRID, className)} data-slot="field-row">
      <Label className={cn(LABEL_CLASS, labelClassName)}>{label}</Label>
      <div className="min-w-0">{children}</div>
    </div>
  );
};

// Related scalar rows (X/Y, W/H) that share one line under the pair's left
// label; the fields inside label inline. An optional `action` (an aspect
// lock) trails the pair at the row's right edge.
export const FieldPair = ({
  action,
  children,
  label,
}: {
  action?: React.ReactNode;
  children: React.ReactNode;
  label: string;
}) => {
  return (
    <div className={LABELED_GRID}>
      <Label className={LABEL_CLASS}>{label}</Label>
      <FieldLabelsProvider labels="inline">
        <div
          className={cn(
            "grid min-w-0 items-center gap-(--field-gap)",
            action
              ? "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
              : "grid-cols-2"
          )}
        >
          {children}
          {action}
        </div>
      </FieldLabelsProvider>
    </div>
  );
};

// A stack that differs across the selection: says so, and offers the
// action that unifies it. Always labeled, whatever the label placement.
export const MixedRow = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      <span className={LABEL_CLASS}>Mixed</span>
      {children}
    </div>
  );
};

export const ColorField = ({
  onChange,
  onInteractionEnd,
  onInteractionStart,
  placeholder,
  stateKey,
  value,
}) => {
  return (
    <ColorPickerField
      onChange={onChange}
      onInteractionEnd={onInteractionEnd}
      onInteractionStart={onInteractionStart}
      placeholder={placeholder}
      size="field"
      stateKey={stateKey}
      value={value}
    />
  );
};
