import type { InstancePresenceRecord } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { getViewportWorldBounds } from "../viewport/viewport-queries";

export const COLLABORATOR_IDLE_TIMEOUT_MS = 3000;
export const COLLABORATOR_INACTIVE_TIMEOUT_MS = 60_000;
export const AGENT_INACTIVE_TIMEOUT_MS = 2 * 60 * 1000;

export type CollaboratorState = "active" | "idle" | "inactive";

export const getCollaborators = (editor: Editor) => {
  const latestByUserId = new Map<string, InstancePresenceRecord>();

  for (const record of Object.values(editor.store.getRecords())) {
    if (record.typeName !== "instance-presence") {
      continue;
    }

    const latest = latestByUserId.get(record.userId);

    if (
      !latest ||
      (record.lastActivityTimestamp ?? 0) > (latest.lastActivityTimestamp ?? 0)
    ) {
      latestByUserId.set(record.userId, record);
    }
  }

  return [...latestByUserId.keys()]
    .sort()
    .map((userId) => latestByUserId.get(userId) as InstancePresenceRecord);
};

export const getCollaboratorState = (
  presence: Pick<InstancePresenceRecord, "kind" | "lastActivityTimestamp">,
  now = Date.now()
): CollaboratorState => {
  const elapsed = presence.lastActivityTimestamp
    ? Math.max(0, now - presence.lastActivityTimestamp)
    : 0;
  const inactiveAfter =
    presence.kind === "agent"
      ? AGENT_INACTIVE_TIMEOUT_MS
      : COLLABORATOR_INACTIVE_TIMEOUT_MS;

  if (elapsed > inactiveAfter) {
    return "inactive";
  }

  return elapsed > COLLABORATOR_IDLE_TIMEOUT_MS ? "idle" : "active";
};

export const isCursorInViewport = (
  editor: Editor,
  cursor: { x: number; y: number }
) => {
  const viewport = getViewportWorldBounds(editor);

  if (!viewport) {
    return true;
  }

  const { zoom } = editor;

  return !(
    cursor.x < viewport.minX - 12 / zoom ||
    cursor.y < viewport.minY - 16 / zoom ||
    cursor.x > viewport.maxX - 12 / zoom ||
    cursor.y > viewport.maxY - 16 / zoom
  );
};
