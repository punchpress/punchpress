import type { PunchAssetStore } from "@punchpress/engine";

// tldraw `simple-server-example` client asset store: bytes go to the sync
// server, records carry the URL.
export const createRoomAssetStore = (serverUrl: string): PunchAssetStore => ({
  upload: async (_asset, blob) => {
    const src = `${serverUrl}/uploads/${crypto.randomUUID()}`;
    const response = await fetch(src, {
      body: blob,
      headers: { "content-type": blob.type },
      method: "PUT",
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.status}`);
    }

    return { src };
  },
});
