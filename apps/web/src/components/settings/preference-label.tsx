import { ResetIcon } from "@/components/icons/editing";
import { Button } from "@/components/ui/button";

export const PreferenceLabel = ({
  name,
  changed,
  reset,
}: {
  name: string;
  changed: boolean;
  reset: () => void;
}) => (
  <span className="flex items-center gap-1">
    <span data-setting-label="">{name}</span>
    {changed && (
      <Button
        data-reset=""
        size="icon-chrome"
        variant="ghost"
        className="text-muted-foreground"
        title={"Reset " + name.toLowerCase()}
        aria-label={"Reset " + name.toLowerCase()}
        onClick={reset}
      >
        <ResetIcon />
      </Button>
    )}
  </span>
);
