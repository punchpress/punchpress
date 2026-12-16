import type { Glyph } from "@/components/icons/icon";

export const AgentTile = ({ icon: Icon }: { icon: Glyph }) => {
  return (
    <span className="text-muted-foreground flex shrink-0 items-center justify-center">
      <Icon className="size-(--toolbar-icon)" />
    </span>
  );
};
