import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";

// A standalone card in the Studio inspector, drawn like the card-look
// inspector sections it sits beside.
export const StudioCard = ({
  children,
  icon,
  title,
}: {
  children?: ReactNode;
  icon: Parameters<typeof HugeiconsIcon>[0]["icon"];
  title: string;
}) => {
  return (
    <section className="rounded-(--section-card-radius) border border-(--pane-border) bg-(--pane-surface) px-(--panel-px) py-2 shadow-(--pane-shadow)">
      <h3 className="text-(length:--chrome-text) flex min-h-(--section-header-height) items-center gap-1 font-medium">
        <HugeiconsIcon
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
