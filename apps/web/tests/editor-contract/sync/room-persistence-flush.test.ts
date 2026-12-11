import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRooms } from "../../../../sync-server/src/rooms";

test("a shutdown flush right after a write persists it", () => {
  const dir = mkdtempSync(join(tmpdir(), "pp-rooms-"));
  const rooms = createRooms(dir);
  const room = rooms.get("flush");
  const page = room
    .getCurrentSnapshot()
    .documents.find((doc) => doc.state.typeName === "page")?.state;

  room.storage.transaction((txn) => {
    txn.set(page?.id as string, { ...(page as any), name: "Renamed" });
  });
  rooms.flushAll();
  room.close();

  const saved = JSON.parse(readFileSync(join(dir, "flush.json"), "utf8"));
  expect(
    saved.documents.find((doc: any) => doc.state.id === page?.id)?.state.name
  ).toBe("Renamed");
});
