import { useShowToast } from "@/components/ui/toast";

const colors = [
  "background",
  "card",
  "popover",
  "pane-surface",
  "foreground",
  "muted-foreground",
  "border",
  "control-surface",
  "canvas-selected",
  "pane-selected",
  "tab-pill-active-bg",
  "primary",
  "info",
  "success",
  "warning",
  "destructive",
];

export const Example = () => {
  const show = useShowToast();
  return (
    <div className="grid w-full grid-cols-[repeat(auto-fit,minmax(128px,1fr))] gap-4">
      {colors.map((token) => (
        <button
          className="grid gap-2 text-left"
          key={token}
          onClick={async () => {
            await navigator.clipboard.writeText(`var(--${token})`);
            show({ message: `Copied --${token}` });
          }}
          title="Copy CSS variable"
          type="button"
        >
          <span
            className="h-16 rounded-md border"
            style={{ backgroundColor: `var(--${token})` }}
          />
          <code className="text-xs">{token}</code>
        </button>
      ))}
    </div>
  );
};
