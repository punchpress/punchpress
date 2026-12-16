import type { ReactNode } from "react";
import { ArrowLeftIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { useSettingsNavigation } from "./settings-navigation";

export function SettingsHeader({
  title,
  action,
  back,
}: {
  title: string;
  action?: ReactNode;
  back?: { section: string; onBack: () => void; autoFocus?: boolean };
}) {
  const { navigate } = useSettingsNavigation();
  return (
    <header className="settings-header">
      {back && (
        <Button
          autoFocus={back.autoFocus}
          className="-ms-1.5"
          size="icon-chrome"
          variant="ghost"
          data-settings-back=""
          title={"Back to " + back.section}
          aria-label={"Back to " + back.section}
          onClick={() => navigate(back.onBack)}
        >
          <ArrowLeftIcon />
        </Button>
      )}
      <h2 className="flex-1 truncate" title={title}>
        {title}
      </h2>
      {action}
    </header>
  );
}
