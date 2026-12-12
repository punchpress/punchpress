import type { Glyph } from "@/components/icons/icon";

export const AgentTile = ({ icon: Icon }: { icon: Glyph }) => {
  return (
    <span className="bg-muted-foreground/10 text-foreground flex size-7 shrink-0 items-center justify-center rounded-(--chrome-radius)">
      <Icon className="size-(--chrome-icon)" />
    </span>
  );
};
