import type { ReactNode } from "react";
import { Icon } from "@/components/icons/icon";

// A standalone card in the Studio inspector, drawn like the card-look
// inspector sections it sits beside.
export const StudioCard = ({
  children,
  icon,
  title,
}: {
  children?: ReactNode;
  icon: Parameters<typeof Icon>[0]["icon"];
  title: string;
}) => {
  return (
    <section className="shrink-0 border-b border-(--pane-divider) px-(--panel-px) py-1.5 last:border-b-0">
      <h3 className="flex min-h-(--section-header-height) items-center gap-1 text-(length:--chrome-text) font-medium">
        <Icon
          className="text-muted-foreground"
          icon={icon}
          size={14}
          strokeWidth={1.7}
        />
        {title}
      </h3>
      {children ? (
        <div className="mt-(--section-title-gap)">{children}</div>
      ) : null}
    </section>
  );
};
