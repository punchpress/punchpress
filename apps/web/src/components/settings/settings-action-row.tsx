import { type ReactNode, useId } from "react";
import type { Glyph } from "@/components/icons/icon";
import { Button } from "@/components/ui/button";

export function SettingsActionRow({
  icon: Icon,
  name,
  summary,
  action,
  actionLabel,
  onAction,
  autoFocus,
}: {
  icon: Glyph;
  name: string;
  summary: ReactNode;
  action: string;
  actionLabel?: string;
  onAction: () => void;
  autoFocus?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-3 py-1 ps-3 pe-2">
      <Icon className="text-muted-foreground size-(--chrome-icon) shrink-0" />
      <span className="min-w-0 flex-1 truncate" title={name}>
        {name}
      </span>
      <span
        id={id}
        className="text-muted-foreground max-w-[45%] truncate text-(length:--chrome-text-sm)"
      >
        {summary}
      </span>
      <Button
        autoFocus={autoFocus}
        size="chrome"
        variant="outline"
        className="min-w-16"
        aria-label={actionLabel ?? action + " " + name}
        aria-describedby={id}
        onClick={onAction}
      >
        {action}
      </Button>
    </div>
  );
}
