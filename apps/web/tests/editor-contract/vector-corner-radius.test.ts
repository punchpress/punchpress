import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";

const createRectanglePathNode = () => {
  return {
    closed: true,
    appearance: createSolidAppearance({
      fill: "#ffffff",
      stroke: "#000000",
      strokeWidth: 12,
    }),
    fillRule: "nonzero",
    id: "vector-node",
    parentId: "root",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -120, y: -90 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 120, y: -90 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 120, y: 90 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -120, y: 90 },
        pointType: "corner" as const,
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 320,
      y: 220,
    },
    type: "path",
    visible: true,
  } as const;
};

const createImportedRoundedCornerPathNode = () => {
  const handleLength = 13.254_833_995_939_045;

  return {
    closed: true,
    appearance: createSolidAppearance({
      fill: "#ffffff",
      stroke: "#000000",
      strokeWidth: 12,
    }),
    fillRule: "nonzero",
    id: "imported-rounded-corner-vector-node",
    parentId: "root",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: -handleLength },
        point: { x: -120, y: -66 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: -handleLength, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -96, y: -90 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 120, y: -90 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 120, y: 90 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -120, y: 90 },
        pointType: "corner" as const,
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 320,
      y: 220,
    },
    type: "path",
    visible: true,
  } as const;
};

const createIrregularPolygonPathNode = () => {
  return {
    closed: true,
    appearance: createSolidAppearance({
      fill: "#ffffff",
      stroke: "#000000",
      strokeWidth: 12,
    }),
    fillRule: "nonzero",
    id: "irregular-polygon-vector-node",
    parentId: "root",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -50, y: -10 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 10, y: -45 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 95, y: -5 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 75, y: 70 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -20, y: 85 },
        pointType: "corner" as const,
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 320,
      y: 220,
    },
    type: "path",
    visible: true,
  } as const;
};

describe("vector corner radius", () => {
  test("sets live corner radius on eligible vector points and rounds the rendered path", () => {
    const editor = new Editor();
    const node = createRectanglePathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });

    expect(
      editor.document.paths.corners.canRoundPoint(
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(true);
    expect(
      editor.document.paths.corners.setPointRadius(
        24,
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(true);
    expect(
      editor.document.paths.corners.getPointRadius(
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBeCloseTo(24, 6);
    const nextNode = editor.nodes.get(node.id);

    expect(nextNode?.type).toBe("path");
    expect(nextNode?.type === "path" ? nextNode.segments : null).toHaveLength(
      5
    );
    expect(
      nextNode?.type === "path" ? nextNode.segments[0]?.point : null
    ).toEqual({ x: -120, y: -66 });
    expect(
      nextNode?.type === "path" ? nextNode.segments[1]?.point : null
    ).toEqual({ x: -96, y: -90 });
    expect(
      nextNode?.type === "path" ? nextNode.segments[0]?.pointType : null
    ).toBe("corner");
    expect(
      nextNode?.type === "path" ? nextNode.segments[1]?.pointType : null
    ).toBe("corner");
    expect(editor.document.paths.corners.getSummary(node.id)?.max).toBeCloseTo(
      180,
      6
    );
    expect(editor.nodes.getGeometry(node.id)?.paths[0]?.d).toContain("C");
  });

  test("rejects live corner radius on smooth vector points", () => {
    const editor = new Editor();
    const node = createRectanglePathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });
    editor.document.paths.points.setType(
      "smooth",
      node.id,
      editor.tools.pathEditing.point
    );

    expect(
      editor.document.paths.corners.canRoundPoint(
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(false);
    expect(
      editor.document.paths.corners.setPointRadius(
        24,
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(false);
  });

  test("detects an imported rounded corner from either trim point", () => {
    const editor = new Editor();
    const node = createImportedRoundedCornerPathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });

    expect(
      editor.document.paths.corners.canRoundPoint(
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(true);
    expect(
      editor.document.paths.corners.getPointRadius(
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBeCloseTo(24, 3);

    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 1,
    });

    expect(
      editor.document.paths.corners.canRoundPoint(
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(true);
    expect(
      editor.document.paths.corners.getPointRadius(
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBeCloseTo(24, 3);
  });

  test("editing an imported rounded corner updates both trim points", () => {
    const editor = new Editor();
    const node = createImportedRoundedCornerPathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });

    expect(
      editor.document.paths.corners.setPointRadius(
        36,
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(true);

    const nextNode = editor.nodes.get(node.id);

    expect(nextNode?.type).toBe("path");
    expect(
      nextNode?.type === "path" ? nextNode.segments[0]?.point.x : null
    ).toBe(-120);
    expect(
      nextNode?.type === "path" ? nextNode.segments[0]?.point.y : null
    ).toBeCloseTo(-54, 6);
    expect(
      nextNode?.type === "path" ? nextNode.segments[1]?.point : null
    ).toEqual({ x: -84, y: -90 });
    expect(
      nextNode?.type === "path" ? nextNode.segments[0]?.pointType : null
    ).toBe("corner");
    expect(
      nextNode?.type === "path" ? nextNode.segments[1]?.pointType : null
    ).toBe("corner");
  });

  test("reducing an imported rounded corner to zero collapses it back to one sharp corner point", () => {
    const editor = new Editor();
    const node = createImportedRoundedCornerPathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 1,
    });

    expect(
      editor.document.paths.corners.setPointRadius(
        0,
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(true);

    const nextNode = editor.nodes.get(node.id);

    expect(nextNode?.type).toBe("path");
    expect(nextNode?.type === "path" ? nextNode.segments : null).toHaveLength(
      4
    );
    expect(
      nextNode?.type === "path" ? nextNode.segments[0]?.point : null
    ).toEqual({ x: -120, y: -90 });
    expect(
      nextNode?.type === "path" ? nextNode.segments[0]?.handleIn : null
    ).toEqual({ x: 0, y: 0 });
    expect(
      nextNode?.type === "path" ? nextNode.segments[0]?.handleOut : null
    ).toEqual({ x: 0, y: 0 });
    expect(
      nextNode?.type === "path" ? nextNode.segments[0]?.pointType : null
    ).toBe("corner");
  });

  test("rejects live corner radius on open-path endpoints", () => {
    const editor = new Editor();
    const node = createRectanglePathNode();
    const openNode = {
      ...node,
      closed: false,
      id: "open-vector-node",
    };

    editor.getState().loadNodes([openNode]);
    editor.selection.select(openNode.id);
    editor.tools.pathEditing.start(openNode.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });

    expect(
      editor.document.paths.corners.canRoundPoint(
        openNode.id,
        editor.tools.pathEditing.point
      )
    ).toBe(false);
    expect(
      editor.document.paths.corners.setPointRadius(
        24,
        openNode.id,
        editor.tools.pathEditing.point
      )
    ).toBe(false);
    expect(editor.nodes.getRenderGeometry(openNode.id)?.paths[0]).toMatchObject(
      {
        closed: false,
      }
    );
    expect(
      editor.nodes.getRenderGeometry(openNode.id)?.paths[0]?.d
    ).not.toContain("Z");
  });

  test("summarizes all eligible vector corners when no point is selected", () => {
    const editor = new Editor();
    const node = createRectanglePathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);

    const initialSummary = editor.document.paths.corners.getSummary(node.id);

    expect(initialSummary).toMatchObject({
      eligibleCount: 4,
      isMixed: false,
      value: 0,
    });
    expect(initialSummary?.max).toBeCloseTo(90, 6);

    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });
    expect(
      editor.document.paths.corners.setPointRadius(
        12,
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(true);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 3,
    });
    expect(
      editor.document.paths.corners.setPointRadius(
        30,
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(true);
    editor.tools.pathEditing.setPoint(null);

    const mixedSummary = editor.document.paths.corners.getSummary(node.id);

    expect(mixedSummary).toMatchObject({
      eligibleCount: 4,
      isMixed: true,
      value: null,
    });
    expect(mixedSummary?.max).toBeCloseTo(180, 6);
  });

  test("bulk path corner radius applies to all eligible vector corners", () => {
    const editor = new Editor();
    const node = createRectanglePathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);

    expect(editor.document.paths.corners.setRadius(18, node.id)).toBe(true);
    const summary = editor.document.paths.corners.getSummary(node.id);

    expect(summary).toMatchObject({
      eligibleCount: 4,
      isMixed: false,
    });
    expect(summary?.value).toBeCloseTo(18, 6);
    expect(summary?.max || 0).toBeGreaterThan(summary?.value || 0);

    const nextNode = editor.nodes.get(node.id);
    expect(nextNode?.type).toBe("path");
    expect(
      nextNode?.type === "path"
        ? nextNode.segments.map((segment) => {
            return Object.hasOwn(segment, "cornerRadius");
          })
        : null
    ).toEqual([false, false, false, false, false, false, false, false]);
  });

  test("bulk path corner radius keeps the same stable maximum while increasing an existing uniform round", () => {
    const editor = new Editor();
    const node = createRectanglePathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);

    expect(editor.document.paths.corners.setRadius(40, node.id)).toBe(true);
    expect(
      editor.document.paths.corners.getSummary(node.id)?.value
    ).toBeCloseTo(40, 6);
    expect(editor.document.paths.corners.getStableMax(node.id)).toBeCloseTo(
      90,
      2
    );

    expect(editor.document.paths.corners.setRadius(80, node.id)).toBe(true);

    const summary = editor.document.paths.corners.getSummary(node.id);

    expect(summary).toMatchObject({
      eligibleCount: 4,
      isMixed: false,
    });
    expect(summary?.value).toBeCloseTo(80, 6);
    expect(summary?.max || 0).toBeGreaterThan(summary?.value || 0);
    expect(editor.document.paths.corners.getStableMax(node.id)).toBeCloseTo(
      90,
      2
    );

    expect(editor.document.paths.corners.setRadius(200, node.id)).toBe(true);

    const clampedSummary = editor.document.paths.corners.getSummary(node.id);

    expect(clampedSummary).toMatchObject({
      eligibleCount: 4,
      isMixed: false,
    });
    expect(clampedSummary?.value).toBeCloseTo(90, 2);
    expect(editor.document.paths.corners.getStableMax(node.id)).toBeCloseTo(
      90,
      2
    );

    const nextNode = editor.nodes.get(node.id);

    expect(nextNode?.type).toBe("path");
    expect(
      nextNode?.type === "path"
        ? nextNode.segments.filter((_, segmentIndex) => {
            return editor.document.paths.corners.canRoundPoint(node.id, {
              contourIndex: 0,
              segmentIndex,
            });
          }).length
        : null
    ).toBe(8);
  });

  test("bulk path corner radius summarizes only the selected vector corners when multiple points are selected", () => {
    const editor = new Editor();
    const node = createRectanglePathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });
    expect(
      editor.document.paths.corners.setPointRadius(
        12,
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(true);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 3,
    });
    expect(
      editor.document.paths.corners.setPointRadius(
        30,
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(true);
    editor.tools.pathEditing.setPoints([
      {
        contourIndex: 0,
        segmentIndex: 0,
      },
      {
        contourIndex: 0,
        segmentIndex: 2,
      },
    ]);

    const summary = editor.document.paths.corners.getSummary(node.id);

    expect(summary).toMatchObject({
      eligibleCount: 2,
      isMixed: true,
      value: null,
    });
    expect(summary?.max).toBeCloseTo(180, 6);
  });

  test("reports the geometric max for selected vector points", () => {
    const editor = new Editor();
    const node = createRectanglePathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });

    expect(
      editor.document.paths.corners.getPointRadius(
        node.id,
        editor.tools.pathEditing.point
      )
    ).toBe(0);

    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });
    editor.tools.pathEditing.setPoints(
      [
        {
          contourIndex: 0,
          segmentIndex: 0,
        },
      ],
      {
        contourIndex: 0,
        segmentIndex: 0,
      }
    );

    expect(editor.document.paths.corners.getSummary(node.id)?.max).toBeCloseTo(
      90,
      6
    );
  });

  test("bulk path corner radius applies only to the selected vector corners when multiple points are selected", () => {
    const editor = new Editor();
    const node = createRectanglePathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoints([
      {
        contourIndex: 0,
        segmentIndex: 0,
      },
      {
        contourIndex: 0,
        segmentIndex: 1,
      },
    ]);

    expect(editor.document.paths.corners.setRadius(18, node.id)).toBe(true);

    const nextNode = editor.nodes.get(node.id);
    expect(nextNode?.type).toBe("path");
    expect(nextNode?.type === "path" ? nextNode.segments : null).toHaveLength(
      6
    );
    expect(
      nextNode?.type === "path"
        ? nextNode.segments.some((segment) => {
            return Object.hasOwn(segment, "cornerRadius");
          })
        : null
    ).toBe(false);
  });

  test("bulk path corner radius clamps before an irregular closed polygon loses live-corner editability", () => {
    const editor = new Editor();
    const node = createIrregularPolygonPathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);

    for (const radius of [
      5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70,
    ]) {
      expect(editor.document.paths.corners.setRadius(radius, node.id)).toBe(
        true
      );
    }

    const summary = editor.document.paths.corners.getSummary(node.id);

    expect(summary).toMatchObject({
      eligibleCount: 5,
    });

    const nextNode = editor.nodes.get(node.id);

    expect(nextNode?.type).toBe("path");
    expect(
      nextNode?.type === "path"
        ? nextNode.segments.filter((_, segmentIndex) => {
            return editor.document.paths.corners.canRoundPoint(node.id, {
              contourIndex: 0,
              segmentIndex,
            });
          }).length
        : null
    ).toBe(10);
  });

  test("bulk path corner radius summary stays uniform for an irregular vector after a bulk apply", () => {
    const editor = new Editor();
    const node = createIrregularPolygonPathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);

    expect(editor.document.paths.corners.setRadius(20, node.id)).toBe(true);

    const summary = editor.document.paths.corners.getSummary(node.id);

    expect(summary).toMatchObject({
      eligibleCount: 5,
      isMixed: false,
    });
    expect(summary?.value).toBeCloseTo(20, 6);
  });
});
