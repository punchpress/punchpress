import { LoadingIcon } from "@/components/icons/status";
import { Button } from "@/components/ui/button";

export const ToolStatus = ({
  busy,
  error,
  idle,
  onRetry,
}: {
  busy?: string;
  error: string;
  idle: string;
  onRetry: () => void;
}) => (
  <div
    aria-live="polite"
    className="text-muted-foreground me-auto flex min-w-0 items-center gap-1.5 tabular-nums"
  >
    {error ? (
      <>
        <p
          className="text-destructive-foreground max-h-14 overflow-y-auto wrap-anywhere"
          role="alert"
        >
          {error}
        </p>
        <Button onClick={onRetry} variant="outline">
          Back
        </Button>
      </>
    ) : busy ? (
      <>
        <LoadingIcon className="size-3 shrink-0 motion-safe:animate-spin" />
        {busy}
      </>
    ) : (
      <span>{idle}</span>
    )}
  </div>
);
