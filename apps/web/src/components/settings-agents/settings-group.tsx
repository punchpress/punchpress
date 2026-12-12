import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const Root = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => {
  return (
    <div
      className={cn(
        "bg-muted/50 dark:bg-muted/30 rounded-(--surface-radius) px-3",
        className
      )}
    >
      {children}
    </div>
  );
};

const Row = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => {
  return (
    <div
      className={cn(
        "border-border/70 flex min-h-11 items-center gap-3 border-t py-2 first:border-t-0",
        className
      )}
    >
      {children}
    </div>
  );
};

const Text = ({ title, detail }: { title: ReactNode; detail?: ReactNode }) => {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-foreground text-(length:--chrome-text)">
        {title}
      </span>
      {detail ? (
        <span className="text-muted-foreground text-(length:--chrome-text-sm)">
          {detail}
        </span>
      ) : null}
    </div>
  );
};

const SectionTitle = ({ children }: { children: ReactNode }) => {
  return (
    <h3 className="text-foreground text-(length:--chrome-text) font-semibold">
      {children}
    </h3>
  );
};

const StatusDot = () => {
  return (
    <span aria-hidden className="bg-success size-1.5 shrink-0 rounded-full" />
  );
};

export const SettingsGroup = { Root, Row, SectionTitle, StatusDot, Text };
