import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultGroupNode,
  createDefaultPathNode,
  createDefaultShapeNode,
  createDefaultVectorContainerNode,
  Editor,
} from "@punchpress/engine";

describe("layer labels", () => {
  test("keeps a path label stable when an unrelated sibling is added", () => {
    const editor = new Editor();
    const path = {
      ...createDefaultPathNode("root"),
      id: "path-node",
    };

    editor.nodes.insert([path]);

    expect(editor.nodes.getLayerRow(path.id)?.label).toBe("Path 1");

    const ellipse = {
      ...createDefaultShapeNode("ellipse"),
      id: "ellipse-node",
    };

    editor.nodes.insert([ellipse]);

    expect(editor.nodes.getLayerRow(path.id)?.label).toBe("Path 1");
    expect(editor.nodes.getLayerRow(ellipse.id)?.label).toBe("Ellipse 1");

    const secondPath = {
      ...createDefaultPathNode("root"),
      id: "second-path-node",
    };

    editor.nodes.insert([secondPath]);

    expect(editor.nodes.getLayerRow(path.id)?.label).toBe("Path 1");
    expect(editor.nodes.getLayerRow(secondPath.id)?.label).toBe("Path 2");

    editor.nodes.setOrder([secondPath.id, ellipse.id, path.id]);

    expect(editor.nodes.getLayerRow(path.id)?.label).toBe("Path 1");
    expect(editor.nodes.getLayerRow(secondPath.id)?.label).toBe("Path 2");

    editor.nodes.delete(path.id);

    expect(editor.nodes.getLayerRow(secondPath.id)?.label).toBe("Path 2");

    editor.nodes.delete(secondPath.id);

    expect(editor.nodes.getLayerRow(secondPath.id)).toBeNull();
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.getLayerRow(secondPath.id)?.label).toBe("Path 2");
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.getLayerRow(path.id)?.label).toBe("Path 1");
    expect(editor.nodes.getLayerRow(secondPath.id)?.label).toBe("Path 2");
  });

  test("keeps a selected generated label stable when brought to front", () => {
    const editor = new Editor();
    const firstEllipse = {
      ...createDefaultShapeNode("ellipse"),
      id: "first-ellipse-node",
    };
    const secondEllipse = {
      ...createDefaultShapeNode("ellipse"),
      id: "second-ellipse-node",
    };

    editor.nodes.insert([firstEllipse, secondEllipse]);
    expect(editor.nodes.getLayerRow(firstEllipse.id)?.label).toBe("Ellipse 1");
    expect(editor.nodes.getLayerRow(secondEllipse.id)?.label).toBe("Ellipse 2");

    editor.selection.select(firstEllipse.id);
    editor.nodes.bringToFront();

    expect(editor.selection.id).toBe(firstEllipse.id);
    expect(editor.nodes.getLayerRow(firstEllipse.id)?.label).toBe("Ellipse 1");
    expect(editor.nodes.getLayerRow(secondEllipse.id)?.label).toBe("Ellipse 2");
  });

  test("resets generated label allocation when a document is loaded", () => {
    const editor = new Editor();
    const firstPath = {
      ...createDefaultPathNode("root"),
      id: "first-path-node",
    };
    const secondPath = {
      ...createDefaultPathNode("root"),
      id: "second-path-node",
    };

    editor.nodes.insert([firstPath, secondPath]);
    expect(editor.nodes.getLayerRow(secondPath.id)?.label).toBe("Path 2");

    const replacementEditor = new Editor();
    const loadedPath = {
      ...createDefaultPathNode("root"),
      id: "loaded-path-node",
    };
    replacementEditor.nodes.insert([loadedPath]);

    editor.document.load(replacementEditor.document.serialize());

    expect(editor.nodes.getLayerRow(loadedPath.id)?.label).toBe("Path 1");
  });

  test("keeps unnamed container fallback labels stable", () => {
    const editor = new Editor();
    const group = {
      ...createDefaultGroupNode(""),
      id: "group-node",
    };
    const artboard = {
      ...createDefaultArtboardNode(""),
      id: "artboard-node",
    };
    const vector = {
      ...createDefaultVectorContainerNode(),
      id: "vector-node",
      name: "",
    };

    editor.nodes.insert([group, artboard, vector]);

    expect(editor.nodes.getLayerRow(group.id)?.label).toBe("Group 1");
    expect(editor.nodes.getLayerRow(artboard.id)?.label).toBe("Artboard 1");
    expect(editor.nodes.getLayerRow(vector.id)?.label).toBe("Vector 1");

    const secondGroup = {
      ...createDefaultGroupNode(""),
      id: "second-group-node",
    };
    const secondArtboard = {
      ...createDefaultArtboardNode(""),
      id: "second-artboard-node",
    };
    const secondVector = {
      ...createDefaultVectorContainerNode(),
      id: "second-vector-node",
      name: "",
    };

    editor.nodes.insert([secondGroup, secondArtboard, secondVector]);

    expect(editor.nodes.getLayerRow(group.id)?.label).toBe("Group 1");
    expect(editor.nodes.getLayerRow(artboard.id)?.label).toBe("Artboard 1");
    expect(editor.nodes.getLayerRow(vector.id)?.label).toBe("Vector 1");
    expect(editor.nodes.getLayerRow(secondGroup.id)?.label).toBe("Group 2");
    expect(editor.nodes.getLayerRow(secondArtboard.id)?.label).toBe(
      "Artboard 2"
    );
    expect(editor.nodes.getLayerRow(secondVector.id)?.label).toBe("Vector 2");

    editor.nodes.setOrder([
      secondGroup.id,
      secondArtboard.id,
      secondVector.id,
      vector.id,
      artboard.id,
      group.id,
    ]);

    expect(editor.nodes.getLayerRow(group.id)?.label).toBe("Group 1");
    expect(editor.nodes.getLayerRow(artboard.id)?.label).toBe("Artboard 1");
    expect(editor.nodes.getLayerRow(vector.id)?.label).toBe("Vector 1");
    expect(editor.nodes.getLayerRow(secondGroup.id)?.label).toBe("Group 2");
    expect(editor.nodes.getLayerRow(secondArtboard.id)?.label).toBe(
      "Artboard 2"
    );
    expect(editor.nodes.getLayerRow(secondVector.id)?.label).toBe("Vector 2");

    const namedGroup = {
      ...createDefaultGroupNode("Named Group"),
      id: "named-group-node",
    };
    editor.nodes.insert([namedGroup]);
    expect(editor.nodes.getLayerRow(namedGroup.id)?.label).toBe("Named Group");
  });
});

test("locking a group excludes its descendants from editing until unlocked", () => {
  const editor = new Editor();
  const group = createDefaultGroupNode();
  const child = { ...createDefaultShapeNode("ellipse"), parentId: group.id };
  editor.nodes.insert([group, child]);
  editor.selection.select(child.id);
  editor.nodes.toggleLock(group.id);
  expect(editor.selection.ids).toEqual([]);
  editor.selection.set([child.id, group.id]);
  expect(editor.selection.ids).toEqual([]);
  editor.nodes.renameLayer(child.id, "Hidden edit");
  editor.nodes.delete(child.id);
  expect(editor.nodes.get(child.id)?.name).toBeUndefined();
  expect(editor.nodes.isLocked(child.id)).toBe(true);
  editor.nodes.toggleLock(group.id);
  editor.nodes.renameLayer(child.id, "Moon");
  expect(editor.nodes.getLayerRow(child.id)?.label).toBe("Moon");
  expect(editor.history.undo()).toBe(true);
  expect(editor.nodes.getLayerRow(child.id)?.label).toBe("Ellipse 1");
});

test("native designs restore custom layer names, colors and locks", async () => {
  const editor = new Editor();
  editor.nodes.addArtboard({ x: 0, y: 0 });
  const board = editor.nodes.all[0];
  const child = { ...createDefaultShapeNode("star"), parentId: board.id };
  editor.nodes.insert([child]);
  editor.nodes.renameLayer(child.id, "Polaris");
  editor.nodes.update(child.id, { layerColor: "orange" });
  editor.nodes.update(board.id, { layerColor: "blue" });
  editor.nodes.toggleLock(child.id);
  const reopened = new Editor();
  await reopened.document.design.load(
    await editor.document.design.save("Night")
  );
  expect(reopened.nodes.get(child.id)).toMatchObject({
    name: "Polaris",
    layerColor: "orange",
    locked: true,
  });
  expect(reopened.nodes.get(board.id)?.layerColor).toBe("blue");
});
