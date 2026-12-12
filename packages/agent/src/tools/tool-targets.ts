import type { Editor } from "@punchpress/engine";
import { createLocalFontDescriptor } from "@punchpress/punch-schema";
import type { AgentHost } from "../agent-host";
import type { AgentFont } from "../edit/resolve-font";
import { createReadCopy } from "../read/to-focused";
import type { AgentSession } from "../session/agent-session";
import { AgentToolError } from "./tool-error";

// Cape's addressing: an omitted frame is the one the person is looking at
// (holding the selection), else the document's only frame.
export function resolveFrameId(
  session: AgentSession,
  frameId: string | undefined
): string;
export function resolveFrameId(
  session: AgentSession,
  frameId: string | undefined,
  options: { optional: true }
): string | null;
export function resolveFrameId(
  session: AgentSession,
  frameId: string | undefined,
  { optional = false } = {}
) {
  const copy = createReadCopy(session.editor.store.getRecords());

  if (frameId) {
    if (
      copy.records.get(frameId)?.typeName !== "node" ||
      copy.node(frameId).type !== "artboard"
    ) {
      throw new AgentToolError(
        `No frame ${frameId}. read_document lists frames.`
      );
    }
    return frameId;
  }

  const selected = session
    .getPersonSelection()
    .find((nodeId) => copy.hasNode(nodeId));
  const selectedFrame = selected ? copy.frameOf(selected) : null;

  if (selectedFrame) {
    return selectedFrame.id;
  }

  const frames = [...copy.records.values()].filter(
    (record) => record.typeName === "node" && record.type === "artboard"
  );

  if (frames.length === 1) {
    return frames[0].id;
  }

  if (optional) {
    return null;
  }

  throw new AgentToolError(
    `Name a frame: ${frames.map((frame) => `${frame.id} (${(frame as any).name})`).join(", ") || "the document has none"}.`
  );
}

export const listAgentFonts = (
  host: AgentHost,
  editor: Editor
): AgentFont[] => {
  const fonts = host.listFonts?.(editor) ?? editor.availableFonts ?? [];
  const byName = new Map<string, AgentFont>();

  for (const font of [editor.getDefaultFont(), ...fonts]) {
    const descriptor = createLocalFontDescriptor(font);
    byName.set(descriptor.postscriptName, descriptor);
  }

  return [...byName.values()];
};
