import { getCollaboratorColor, type PresenceUser } from "@punchpress/engine";

export interface RoomLink {
  roomId: string;
  serverUrl: string;
  user: PresenceUser;
}

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const SERVER_SCHEME = /^(http|ws)s?:\/\//;
const WS_SCHEME = /^ws/;
const HTTP_SCHEME = /^http/;
const TRAILING_SLASHES = /\/+$/;

export const TAB_ID = crypto.randomUUID();

export const readRoomLink = (search: string): RoomLink | null => {
  const params = new URLSearchParams(search);
  const roomId = params.get("room");
  const sync = params.get("sync");

  const serverUrl = sync ? parseServerUrl(sync) : null;

  if (!(roomId && serverUrl && SAFE_ID.test(roomId))) {
    return null;
  }

  return {
    roomId,
    serverUrl,
    user: {
      color: getCollaboratorColor(TAB_ID),
      id: TAB_ID,
      name: params.get("name")?.trim() || "Guest",
    },
  };
};

export const getRoomSocketUrl = (link: RoomLink) =>
  `${link.serverUrl.replace(HTTP_SCHEME, "ws")}/connect/${link.roomId}`;

const parseServerUrl = (sync: string) => {
  if (!(SERVER_SCHEME.test(sync) && URL.canParse(sync))) {
    return null;
  }

  return sync.replace(WS_SCHEME, "http").replace(TRAILING_SLASHES, "");
};

export const roomLink =
  typeof window === "undefined" ? null : readRoomLink(window.location.search);
