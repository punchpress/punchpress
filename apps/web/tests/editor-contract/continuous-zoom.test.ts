import { describe, expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";

const load = () => {
  const editor = new Editor();
  const node = createDefaultShapeNode("polygon");

  editor.getState().loadNodes([{ ...node, id: "a" }] as never);

  return editor;
};

const track = (editor: Editor) => {
  const events: string[] = [];

  editor.viewport.subscribeContinuousZoom(() => {
    events.push(editor.viewport.continuousZoom?.owner ?? "ended");
  });

  return events;
};

describe("continuous zoom", () => {
  test("a session ends once and requests one exact render", () => {
    const editor = load();
    const events = track(editor);
    const revision = editor.viewport.getContinuousZoomExactRenderRevision();
    const session = editor.viewport.beginContinuousZoom("pinch");

    // Repeated begins from the same owner continue the session.
    expect(editor.viewport.beginContinuousZoom("pinch")).toBe(session);
    expect(editor.viewport.endContinuousZoom(session, "end")).toBe(true);
    expect(editor.viewport.endContinuousZoom(session, "end")).toBe(false);
    expect(editor.viewport.continuousZoom).toBeNull();
    expect(editor.viewport.getContinuousZoomExactRenderRevision()).toBe(
      revision + 1
    );
    expect(events).toEqual(["pinch", "ended"]);
  });

  test("a stale token cannot end a newer session", () => {
    const editor = load();
    const wheel = editor.viewport.beginContinuousZoom("wheel");
    const scrub = editor.viewport.beginContinuousZoom("scrub");

    expect(editor.viewport.continuousZoom).toBe(scrub);
    expect(editor.viewport.endContinuousZoom(wheel, "idle")).toBe(false);
    expect(editor.viewport.continuousZoom).toBe(scrub);
  });

  test("discrete zoom, edits, and drags interrupt; camera moves do not", () => {
    const editor = load();

    editor.viewport.beginContinuousZoom("pinch");
    editor.getState().setViewport({ x: 10, y: 10, zoom: 0.5 });
    editor.selection.setHoveredNode("a");

    expect(editor.viewport.continuousZoom?.owner).toBe("pinch");

    editor.viewport.zoomTo(2);

    expect(editor.viewport.continuousZoom).toBeNull();

    editor.viewport.beginContinuousZoom("scrub");
    editor.viewport.zoomTo(2, { continuous: true });

    expect(editor.viewport.continuousZoom?.owner).toBe("scrub");

    editor.nodes.update("a", { opacity: 0.5 });

    expect(editor.viewport.continuousZoom).toBeNull();

    editor.viewport.beginContinuousZoom("wheel");
    editor.selection.set(["a"]);

    const session = editor.selection.transform.beginDrag({ nodeIds: ["a"] });

    editor.selection.transform.updateDrag(session, { delta: { x: 4, y: 0 } });

    expect(editor.viewport.continuousZoom).toBeNull();

    editor.selection.transform.endDrag(session, { cancel: true });
  });

  test("a continuous zoom leaves the store camera to its interaction", () => {
    const editor = load();
    const session = editor.viewport.beginContinuousZoom("pinch");
    const nodes = editor.nodes.all;

    editor.viewport.endContinuousZoom(session, "end");

    expect(editor.nodes.all).toBe(nodes);
    expect(editor.history.undo()).toBeFalsy();
  });
});
