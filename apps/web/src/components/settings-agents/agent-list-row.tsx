import type { ReactNode } from "react";
import type { Glyph } from "@/components/icons/icon";
import { ChevronRightIcon } from "@/components/icons/navigation";
import { AgentTile } from "./agent-tile";
import { SettingsGroup } from "./settings-group";

export const AgentListRow = ({
  children,
  icon,
  name,
  onOpen,
}: {
  children?: ReactNode;
  icon: Glyph;
  name: string;
  onOpen: () => void;
}) => {
  return (
    <button
      className="group flex min-h-11 w-full items-center gap-3 border-border/70 border-t py-2 text-left first:border-t-0"
      onClick={onOpen}
      type="button"
    >
      <AgentTile icon={icon} />
      <span className="text-(length:--chrome-text) flex-1 truncate text-foreground">
        {name}
      </span>
      {children}
      <ChevronRightIcon className="size-(--chrome-icon) text-muted-foreground group-hover:text-foreground" />
    </button>
  );
};

export const AgentListStatus = ({
  connectedTitle,
  label,
}: {
  connectedTitle?: string;
  label: string;
}) => {
  return (
    <span
      className="text-(length:--chrome-text) flex items-center gap-1.5 text-muted-foreground"
      title={connectedTitle}
    >
      {connectedTitle ? <SettingsGroup.StatusDot /> : null}
      {label}
    </span>
  );
};
