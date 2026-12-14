import type { DesktopUpdateStatus } from "@punchpress/desktop-ipc";
import logoUrl from "@/assets/logo.svg";
import { ArrowUpIcon } from "@/components/icons/navigation";
import { InfoIcon } from "@/components/icons/status";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { MenuItem } from "@/components/ui/menu";
import { Progress } from "@/components/ui/progress";
import { useShowToast } from "@/components/ui/toast";
import type { DesktopUpdate } from "@/hooks/use-desktop-update-status";

export const DesktopUpdateMenuItem = ({
  update,
}: {
  update: DesktopUpdate;
}) => {
  const { status, commands } = update;
  const ready = status.phase === "ready";
  const version = ready ? status.version : commands.currentRelease.version;
  return (
    <MenuItem onClick={() => update.setOpen(true)}>
      {ready ? <ArrowUpIcon className="text-info-foreground" /> : <InfoIcon />}
      {ready ? "Update ready" : "What’s new"}
      <span className="text-muted-foreground ms-auto ps-4 text-(length:--chrome-text-sm) tabular-nums">
        {version}
      </span>
    </MenuItem>
  );
};

const statusText = (status: DesktopUpdateStatus) => {
  switch (status.phase) {
    case "checking":
      return "Looking for a newer version…";
    case "downloading":
      return `Downloading… ${Math.round(status.percent)}%`;
    case "error":
      return "Check your connection and try again.";
    case "ready":
      return "Installs when you quit PunchPress.";
    case "up-to-date":
      return "You’re up to date.";
    case "idle":
      return "Current version";
    default:
      return "";
  }
};

const ReleaseHighlights = ({ notes }: { notes: string }) => {
  const highlights = notes
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (highlights.length === 1) {
    return <p>{highlights[0]}</p>;
  }
  return (
    <ul className="marker:text-muted-foreground list-disc space-y-2 ps-4">
      {highlights.map((highlight) => (
        <li key={highlight}>{highlight}</li>
      ))}
    </ul>
  );
};

export const DesktopUpdateDialog = ({ update }: { update: DesktopUpdate }) => {
  const { commands, open, setOpen, status } = update;
  const showToast = useShowToast();
  const release = status.phase === "ready" ? status : commands.currentRelease;
  const busy = status.phase === "checking" || status.phase === "downloading";
  const notes = busy || status.phase === "error" ? null : release.notes;
  const version =
    status.phase === "downloading" ? status.version : release.version;

  const restart = () => {
    setOpen(false);
    commands.restartToUpdate().catch(() => {
      showToast({
        type: "error",
        message: "Couldn’t restart PunchPress. Quit to install the update.",
      });
    });
  };

  const check = () => {
    commands.check().catch(() => {
      showToast({ type: "error", message: "Couldn’t check for updates." });
    });
  };

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogPopup className="max-w-sm" showCloseButton={false}>
        <DialogHeader className="flex-row items-center gap-3">
          <img alt="" className="size-9" src={logoUrl} />
          <div>
            <DialogTitle>
              {notes && "What’s new in "}
              {status.phase === "error"
                ? "Couldn’t check for updates"
                : `PunchPress ${version ?? ""}`}
            </DialogTitle>
            <DialogDescription aria-live="polite" className="tabular-nums">
              {statusText(status)}
            </DialogDescription>
          </div>
        </DialogHeader>
        {status.phase === "downloading" && (
          <Progress
            aria-label="Downloading update"
            className="mx-(--dialog-pad)"
            value={status.percent}
          />
        )}
        {notes && (
          <DialogPanel className="leading-relaxed select-text">
            <ReleaseHighlights notes={notes} />
          </DialogPanel>
        )}
        <DialogFooter>
          {status.phase === "ready" ? (
            <>
              <Button onClick={update.defer} variant="ghost">
                Later
              </Button>
              <Button onClick={restart}>Restart now</Button>
            </>
          ) : (
            <>
              {!busy && (
                <Button onClick={check} variant="ghost">
                  {status.phase === "error" ? "Try again" : "Check for updates"}
                </Button>
              )}
              <Button onClick={() => setOpen(false)}>
                {busy ? "Close" : "Done"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
};
