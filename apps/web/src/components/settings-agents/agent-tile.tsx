import type { Glyph } from "@/components/icons/icon";

export const AgentTile = ({ icon: Icon }: { icon: Glyph }) => {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-(--chrome-radius) bg-muted-foreground/10 text-foreground">
      <Icon className="size-(--chrome-icon)" />
    </span>
  );
};
