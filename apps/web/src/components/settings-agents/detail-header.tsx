import { ChevronLeftIcon } from "@/components/icons/navigation";

import { Button } from "@/components/ui/button";
import { useAgentSetupContext } from "./agent-setup-context";

export const DetailHeader = ({ title }: { title: string }) => {
  const { setView } = useAgentSetupContext();

  return (
    <div className="-ms-1.5 flex items-center gap-1">
      <Button
        aria-label="Back to agents"
        onClick={() => setView({ kind: "list" })}
        size="icon-chrome"
        title="Back"
        variant="ghost"
      >
        <ChevronLeftIcon />
      </Button>
      <h2 className="text-(length:--dialog-title-text) font-semibold text-foreground">
        {title}
      </h2>
    </div>
  );
};
