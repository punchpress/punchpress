import type { InstancePresenceRecord } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { getViewportWorldBounds } from "../viewport/viewport-queries";

// tldraw `options.ts` defaults.
export const COLLABORATOR_IDLE_TIMEOUT_MS = 3000;
export const COLLABORATOR_INACTIVE_TIMEOUT_MS = 60_000;
// An agent that crashed without `finish_working` goes inactive on its own;
// agents pause between tool calls far longer than a person between moves.
export const AGENT_INACTIVE_TIMEOUT_MS = 2 * 60 * 1000;

export type CollaboratorState = "active" | "idle" | "inactive";

// tldraw `CollaboratorsManager.getCollaborators`: the latest presence per
// user, sorted by user id. The local person's own presence is never in the
// store, so nothing is filtered out.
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

// A missing timestamp counts as active now (tldraw issue #9017).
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

// tldraw `utils/collaborators.ts`, with a margin for the cursor glyph. No
// mounted viewer (headless) counts as visible.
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
