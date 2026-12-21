import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";

// Mirrors react-infinite-viewer under the canvas adapter: every viewer move
// echoes synchronously through the scroll handler, which hands the camera to
// `syncViewportFromViewer`. The viewer rounds positions to 1/100 px, like a
// viewer whose applied camera differs from the request.
const mountViewer = (editor: Editor) => {
  let camera = { x: 0, y: 0, zoom: 1 };
  const calls: string[] = [];
  const round = (value: number) => Math.round(value * 100) / 100;
  const echo = () => {
    editor.viewport.syncFromViewer();
  };
  const viewer = {
    getScrollLeft: () => camera.x,
    getScrollTop: () => camera.y,
    getZoom: () => camera.zoom,
    // A native wheel pan: the viewer moves itself, then emits scroll.
    nativeScrollTo: (x: number, y: number) => {
      camera = { ...camera, x: round(x), y: round(y) };
      echo();
    },
    scrollTo: (x: number, y: number) => {
      calls.push("scrollTo");
      camera = { ...camera, x: round(x), y: round(y) };
      echo();
    },
    setTo: (next) => {
      calls.push("setTo");
      // Intermediate echo before the zoom lands, like the vendor's setTo.
      camera = { ...camera, x: round(next.x) + 5 };
      echo();
      camera = { x: round(next.x), y: round(next.y), zoom: next.zoom };
      echo();
    },
  };

  editor.viewport.attach({
    host: {
      getBoundingClientRect: () => ({
        height: 800,
        left: 0,
        top: 0,
        width: 1200,
      }),
    },
    viewer,
  });
  calls.length = 0;

  return { calls, viewer };
};

const countPresentations = (editor: Editor) => {
  const counter = { count: 0 };

  editor.viewport.subscribePresentation(() => {
    counter.count += 1;
  });

  return counter;
};

describe("viewport camera publication", () => {
  test("opening publishes only the fitted camera and returning keeps a manual zoom", () => {
    const editor = new Editor();
    const artboard = createDefaultArtboardNode();
    const clipped = createDefaultShapeNode("ellipse");
    clipped.parentId = artboard.id;
    clipped.transform.x = 80_000;
    const hidden = createDefaultArtboardNode();
    hidden.visible = false;
    hidden.transform.x = -80_000;

    editor.document.load(createPunchFileFromNodes([artboard, clipped, hidden]));
    const presentations = countPresentations(editor);
    const { viewer } = mountViewer(editor);

    expect(editor.viewport.zoom).toBeCloseTo((800 - 48) / artboard.height, 6);
    expect(presentations.count).toBe(1);
    expect(editor.viewport.getState()).toEqual(editor.getState().viewport);

    const manual = { x: 40, y: 30, zoom: 2 };
    editor.viewport.moveTo(manual);
    editor.viewport.detach(viewer);
    mountViewer(editor);
    expect(editor.viewport.getState()).toEqual(manual);
  });

  test("a discrete move publishes the applied camera once and writes the store", () => {
    const editor = new Editor();
    mountViewer(editor);
    const presentations = countPresentations(editor);

    editor.viewport.moveTo({ x: 120.004, y: -40, zoom: 0.5 });

    expect(presentations.count).toBe(1);
    expect(editor.viewport.isInteracting).toBe(false);
    expect(editor.viewport.getState()).toEqual({ x: 120, y: -40, zoom: 0.5 });
    expect(editor.getState().viewport).toEqual({ x: 120, y: -40, zoom: 0.5 });
  });

  test("moves inside a held interaction stay off the store until release", () => {
    const editor = new Editor();
    const { calls } = mountViewer(editor);
    const presentations = countPresentations(editor);
    let storeWrites = 0;
    const unsubscribe = editor.sessionStore.subscribe((state, previous) => {
      if (state.viewport !== previous.viewport) {
        storeWrites += 1;
      }
    });

    editor.viewport.setInteracting(true);
    editor.viewport.moveTo({ x: 10, y: 10, zoom: 0.8 });
    editor.viewport.moveTo({ x: 20, y: 10, zoom: 0.8 });
    editor.viewport.moveTo({ x: 20, y: 10, zoom: 0.8 });

    expect(calls).toEqual(["setTo", "scrollTo"]);
    expect(presentations.count).toBe(2);
    expect(storeWrites).toBe(0);
    expect(editor.viewport.getState()).toEqual({ x: 20, y: 10, zoom: 0.8 });

    editor.viewport.setInteracting(false);

    expect(storeWrites).toBe(1);
    expect(editor.getState().viewport).toEqual({ x: 20, y: 10, zoom: 0.8 });
    unsubscribe();
  });

  test("a native viewer scroll is a gesture that settles the store when idle", () => {
    const editor = new Editor();
    const { viewer } = mountViewer(editor);

    viewer.nativeScrollTo(300, 200);

    expect(editor.viewport.isInteracting).toBe(true);
    expect(editor.viewport.getState()).toEqual({ x: 300, y: 200, zoom: 1 });
    expect(editor.getState().viewport).toEqual({ x: 0, y: 0, zoom: 1 });

    // A late echo that leaves the camera in place is not a new gesture.
    expect(editor.viewport.syncFromViewer()).toBe(false);

    editor.viewport.setGestureActive(false);

    expect(editor.viewport.isInteracting).toBe(false);
    expect(editor.getState().viewport).toEqual({ x: 300, y: 200, zoom: 1 });
  });

  test("gesture idle never ends an explicit hold", () => {
    const editor = new Editor();
    const { viewer } = mountViewer(editor);

    editor.viewport.setInteracting(true);
    viewer.nativeScrollTo(50, 0);
    editor.viewport.setGestureActive(false);

    expect(editor.viewport.isInteracting).toBe(true);
    expect(editor.getState().viewport).toEqual({ x: 0, y: 0, zoom: 1 });

    editor.viewport.setInteracting(false);

    expect(editor.getState().viewport).toEqual({ x: 50, y: 0, zoom: 1 });
  });

  test("zoom commands keep the viewport center fixed", () => {
    const editor = new Editor();
    const { viewer } = mountViewer(editor);
    viewer.getContainerWidth = () => 1200;
    viewer.getContainerHeight = () => 800;

    editor.viewport.moveTo({ x: 100, y: 100, zoom: 1 });
    editor.viewport.zoomTo(2);

    // Center (700, 500) stays put: x = 700 - 600 / 2.
    expect(editor.viewport.getState()).toEqual({ x: 400, y: 300, zoom: 2 });
    expect(editor.getState().viewport).toEqual({ x: 400, y: 300, zoom: 2 });
  });

  test("detaching the viewer settles an open gesture", () => {
    const editor = new Editor();
    const { viewer } = mountViewer(editor);

    viewer.nativeScrollTo(80, 40);
    editor.viewport.detach(viewer);

    expect(editor.viewport.isInteracting).toBe(false);
    expect(editor.viewerRef).toBeNull();
    expect(editor.getState().viewport).toEqual({ x: 80, y: 40, zoom: 1 });
  });

  test("reattaching a viewer with an unchanged camera refreshes camera readers", () => {
    const editor = new Editor();
    const { viewer } = mountViewer(editor);
    let overlayRefreshes = 0;

    editor.viewport.moveTo({ x: 30, y: 20, zoom: 1 });
    // Returning to a tab: the canvas detaches, then a viewer already at the
    // stored camera reattaches.
    editor.viewport.detach(viewer);
    editor.onViewportChange = () => {
      overlayRefreshes += 1;
    };
    const presentations = countPresentations(editor);

    editor.viewport.attach({
      host: {
        getBoundingClientRect: () => ({
          height: 800,
          left: 0,
          top: 0,
          width: 1200,
        }),
      },
      viewer,
    });

    expect(editor.viewport.getState()).toEqual({ x: 30, y: 20, zoom: 1 });
    expect(presentations.count).toBe(1);
    expect(overlayRefreshes).toBe(1);
  });

  test("window blur settles a held interaction whose release never arrived", () => {
    const editor = new Editor();
    mountViewer(editor);

    editor.viewport.setInteracting(true);
    editor.viewport.zoomTo(2);
    editor.tools.handleBlur();

    expect(editor.viewport.isInteracting).toBe(false);
    expect(editor.getState().viewport).toEqual(editor.viewport.getState());
    expect(editor.getState().viewport.zoom).toBe(2);
  });
});

test("opposite pinch deltas restore the same camera and discrete zoom finds the next stop", () => {
  const editor = new Editor();
  mountViewer(editor);
  editor.viewport.moveTo({ x: 15, y: -34, zoom: 0.38 });
  for (const deltaY of [-10, 10]) {
    editor.viewport.zoomFromWheel({ clientX: 370, clientY: 250, deltaY });
  }
  expect(editor.viewport.zoom).toBeCloseTo(0.38, 10);
  expect(editor.viewport.x).toBeCloseTo(15, 1);
  expect(editor.viewport.y).toBeCloseTo(-34, 1);
  editor.viewport.zoomIn();
  expect(editor.viewport.zoom).toBe(0.5);
  editor.viewport.zoomOut();
  expect(editor.viewport.zoom).toBe(0.25);
});

test("manual fit all and active frame use the same unobscured space as document open", () => {
  const editor = new Editor();
  const frame = createDefaultArtboardNode();
  const child = createDefaultShapeNode("ellipse");
  child.parentId = frame.id;
  const { viewer } = mountViewer(editor);
  editor.viewport.attach({
    viewer,
    host: editor.hostRef,
    getFitArea: () => ({ x: 300, y: 60, width: 600, height: 640 }),
  });
  editor.document.load(createPunchFileFromNodes([frame, child]));
  const opened = editor.viewport.getState();
  expect(opened.zoom).toBeCloseTo((640 - 48) / frame.height, 6);
  editor.selection.select(child.id);
  editor.viewport.navigate("selection");
  expect(editor.viewport.zoom).toBeGreaterThan(opened.zoom);
  editor.viewport.navigate("frame");
  expect(editor.viewport.getState()).toEqual(opened);
  editor.viewport.zoomIn();
  editor.viewport.navigate("all");
  expect(editor.viewport.getState()).toEqual(opened);
});
