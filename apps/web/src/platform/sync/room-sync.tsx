import type { Editor } from "@punchpress/engine";
import { useLayoutEffect } from "react";
import { useEditorModalBlocking } from "@/components/panels/document-commands/use-editor-modal-blocking";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { interruptCanvasGestures } from "@/editor-react/canvas-interruption";
import { useSync } from "@/editor-react/use-sync";
import { useWorkspace } from "@/workspace/use-workspace";
import { getRoomSocketUrl, type RoomLink, TAB_ID } from "./room-link";

export const RoomSync = ({ link }: { link: RoomLink }) => {
  const editor = useWorkspace().roomEditor;

  if (!editor) {
    return null;
  }

  return <RoomSyncSession editor={editor} link={link} />;
};

const RoomSyncSession = ({
  editor,
  link,
}: {
  editor: Editor;
  link: RoomLink;
}) => {
  const sync = useSync({
    editor,
    sessionId: TAB_ID,
    uri: getRoomSocketUrl(link),
    userInfo: link.user,
  });

  const blocked = sync.status !== "synced-remote";
  useEditorModalBlocking(blocked);
  useLayoutEffect(() => {
    if (sync.status === "error") interruptCanvasGestures();
  }, [sync.status]);

  if (!blocked) return null;
  const loading = sync.status === "loading";
  const message = loading
    ? `Joining ${link.roomId}…`
    : sync.error.needsReload
      ? "This room runs a different version of Punch Press."
      : "The room closed the connection.";

  return (
    <Dialog disablePointerDismissal open>
      <DialogPopup
        blockOutsidePointerEvents
        data-room-status={sync.status}
        showCloseButton={false}
        variant="prompt"
      >
        <DialogTitle className="sr-only">
          {loading ? "Joining room" : "Disconnected"}
        </DialogTitle>
        <p className="text-center font-medium">{message}</p>
        {!loading && (
          <Button onClick={() => window.location.reload()} variant="default">
            Reload to keep editing
          </Button>
        )}
      </DialogPopup>
    </Dialog>
  );
};
