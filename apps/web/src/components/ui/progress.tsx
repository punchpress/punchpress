"use client";

import { Progress as BaseProgress } from "@base-ui/react/progress";

interface ProgressProps {
  "aria-label": string;
  className?: string;
  value: number;
}

export const Progress = ({ value, ...props }: ProgressProps) => (
  <BaseProgress.Root
    data-slot="progress"
    value={Math.min(100, Math.max(0, value))}
    {...props}
  >
    <BaseProgress.Track className="bg-foreground/10 h-1.5 overflow-hidden rounded-full">
      <BaseProgress.Indicator className="bg-info rounded-full motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out" />
    </BaseProgress.Track>
  </BaseProgress.Root>
);
