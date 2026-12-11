import type { ReactNode } from "react";
import { CheckIcon } from "@/components/icons/editing";

export const SetupStep = ({
  children,
  isDone,
  number,
  title,
}: {
  children?: ReactNode;
  isDone: boolean;
  number: number;
  title: string;
}) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 px-1">
        {isDone ? (
          <span className="flex size-4.5 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <CheckIcon className="size-3" strokeWidth={3} />
          </span>
        ) : (
          <span className="text-(length:--chrome-text-sm) flex size-4.5 items-center justify-center rounded-full bg-muted font-medium text-muted-foreground tabular-nums">
            {number}
          </span>
        )}
        <span className="text-(length:--chrome-text) font-semibold text-foreground">
          {title}
        </span>
      </div>
      {children}
    </div>
  );
};
