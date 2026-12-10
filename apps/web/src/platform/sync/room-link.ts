import { getCollaboratorColor, type PresenceUser } from "@punchpress/engine";

export interface RoomLink {
  roomId: string;
  // The sync server's HTTP origin, e.g. `http://127.0.0.1:5858`.
  serverUrl: string;
  user: PresenceUser;
}

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const WS_SCHEME = /^ws/;
const HTTP_SCHEME = /^http/;
const TRAILING_SLASHES = /\/+$/;

// One id per tab and page load, like tldraw's `TAB_ID`: a reload is a new
// session, a StrictMode remount is not.
export const TAB_ID = crypto.randomUUID();

// `?room=<id>&sync=<ws or http origin>&name=<display name>` opens that room
// instead of the scratchpad. Anything else is the standalone app.
export const readRoomLink = (search: string): RoomLink | null => {
  const params = new URLSearchParams(search);
  const roomId = params.get("room");
  const sync = params.get("sync");

  if (!(roomId && sync && SAFE_ID.test(roomId))) {
    return null;
  }

  return {
    roomId,
    serverUrl: sync.replace(WS_SCHEME, "http").replace(TRAILING_SLASHES, ""),
    user: {
      color: getCollaboratorColor(TAB_ID),
      id: TAB_ID,
      name: params.get("name")?.trim() || "Guest",
    },
  };
};

export const roomLink =
  typeof window === "undefined" ? null : readRoomLink(window.location.search);

export const getRoomSocketUrl = (link: RoomLink) =>
  `${link.serverUrl.replace(HTTP_SCHEME, "ws")}/connect/${link.roomId}`;
