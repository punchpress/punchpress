import type { Editor } from "@punchpress/engine";
import { Button } from "@/components/ui/button";
import { useSync } from "@/editor-react/use-sync";
import { useWorkspace } from "@/workspace/use-workspace";
import { getRoomSocketUrl, type RoomLink, TAB_ID } from "./room-link";

// Connects the room tab's editor to its room. Blocks editing until the room
// hydrated the document, and for good when the room refused this client.
// Binds the room tab's editor, not the active one: other tabs are local files.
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

  if (sync.status === "synced-remote") {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/32 backdrop-blur-sm"
      data-room-status={sync.status}
    >
      <div className="bg-popover text-popover-foreground flex max-w-sm flex-col items-center gap-3 rounded-(--dialog-radius) border p-5 text-center text-sm shadow-lg/5">
        {sync.status === "loading" ? (
          <p>Joining {link.roomId}…</p>
        ) : (
          <>
            <p className="font-medium">
              {sync.error.needsReload
                ? "This room runs a different version of Punch Press."
                : "The room closed the connection."}
            </p>
            <Button onClick={() => window.location.reload()} variant="default">
              Reload to keep editing
            </Button>
          </>
        )}
      </div>
    </div>
  );
};
