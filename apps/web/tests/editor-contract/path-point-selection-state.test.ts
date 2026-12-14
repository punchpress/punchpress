import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

describe("path point selection state", () => {
  test("setPathEditingPoints dedupes points and preserves an explicit primary point", () => {
    const editor = new Editor();

    editor.tools.pathEditing.setPoints(
      [
        {
          contourIndex: 0,
          segmentIndex: 1,
        },
        {
          contourIndex: 0,
          segmentIndex: 1,
        },
      ],
      {
        contourIndex: 0,
        segmentIndex: 2,
      }
    );

    expect(editor.tools.pathEditing.point).toEqual({
      contourIndex: 0,
      segmentIndex: 2,
    });
    expect(editor.tools.pathEditing.points).toEqual([
      {
        contourIndex: 0,
        segmentIndex: 1,
      },
      {
        contourIndex: 0,
        segmentIndex: 2,
      },
    ]);
  });

  test("setPathEditingPoints leaves the primary point empty for multi-selection without an explicit primary", () => {
    const editor = new Editor();

    editor.tools.pathEditing.setPoints([
      {
        contourIndex: 0,
        segmentIndex: 1,
      },
      {
        contourIndex: 0,
        segmentIndex: 2,
      },
    ]);

    expect(editor.tools.pathEditing.point).toBeNull();
    expect(editor.tools.pathEditing.points).toEqual([
      {
        contourIndex: 0,
        segmentIndex: 1,
      },
      {
        contourIndex: 0,
        segmentIndex: 2,
      },
    ]);
  });
});
