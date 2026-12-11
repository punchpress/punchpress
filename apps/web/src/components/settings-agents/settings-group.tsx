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
        "rounded-(--surface-radius) bg-muted/50 px-3 dark:bg-muted/30",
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
        "flex min-h-11 items-center gap-3 border-border/70 border-t py-2 first:border-t-0",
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
      <span className="text-(length:--chrome-text) text-foreground">
        {title}
      </span>
      {detail ? (
        <span className="text-(length:--chrome-text-sm) text-muted-foreground">
          {detail}
        </span>
      ) : null}
    </div>
  );
};

const SectionTitle = ({ children }: { children: ReactNode }) => {
  return (
    <h3 className="text-(length:--chrome-text) font-semibold text-foreground">
      {children}
    </h3>
  );
};

const StatusDot = () => {
  return (
    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-success" />
  );
};

export const SettingsGroup = { Root, Row, SectionTitle, StatusDot, Text };
