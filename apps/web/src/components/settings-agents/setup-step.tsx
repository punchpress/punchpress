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
          <span className="bg-primary text-primary-foreground flex size-4.5 items-center justify-center rounded-full">
            <CheckIcon className="size-3" strokeWidth={3} />
          </span>
        ) : (
          <span className="bg-muted text-muted-foreground flex size-4.5 items-center justify-center rounded-full text-(length:--chrome-text-sm) font-medium tabular-nums">
            {number}
          </span>
        )}
        <span className="text-foreground text-(length:--chrome-text) font-semibold">
          {title}
        </span>
      </div>
      {children}
    </div>
  );
};
