import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import {
  getDesktopAppMenuState,
  getPixelSelectionCommandState,
} from "../../src/platform/desktop-menu/desktop-native-menu-state";
import { getEditorActions } from "../../src/platform/desktop-menu/editor-actions";
import { getEditorChoices } from "../../src/platform/desktop-menu/editor-choices";

const createShapeNode = (id: string) => {
  return {
    cornerRadius: 24,
    appearance: createSolidAppearance({ fill: "#000000" }),
    height: 160,
    id,
    parentId: "root",
    shape: "polygon" as const,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 600,
      y: 450,
    },
    type: "shape" as const,
    visible: true,
    width: 260,
  };
};

describe("desktop native menu state", () => {
  test("layer commands and choices follow the current selection", () => {
    const editor = new Editor();
    editor
      .getState()
      .loadNodes([createShapeNode("one"), createShapeNode("two")]);
    editor.selection.select("one");
    const actions = () => getEditorActions(editor);
    expect(actions().selection).toMatchObject({
      enabled: true,
      label: "Zoom to Layer",
    });
    expect(actions().group.enabled).toBe(false);
    editor.nodes.selectLayerRows(["one", "two"]);
    expect(actions().selection.label).toBe("Zoom to Selection");
    expect(actions().group.enabled).toBe(true);
    getEditorChoices(editor)
      .color.find((entry) => entry.value === "blue")
      ?.run();
    expect(editor.nodes.get("one")?.layerColor).toBe("blue");
    expect(editor.nodes.get("two")?.layerColor).toBe("blue");
    actions().group.run();
    expect(actions().ungroup.enabled).toBe(true);
    actions()["clear-layers"].run();
    expect(actions().selection.enabled).toBe(false);
    expect(getEditorChoices(editor).color).toHaveLength(0);
  });

  test("does not expose path editing as a native menu command", () => {
    const editor = new Editor();
    const shapeNode = createShapeNode("shape-node");

    editor.getState().loadNodes([shapeNode]);
    editor.selection.select(shapeNode.id);

    expect(getDesktopAppMenuState(editor, [shapeNode.id])).toEqual({
      canDelete: true,
      canFlip: true,
      canJoinCurves: false,
      compoundOperation: null,
      canMakeCompoundPath: false,
      canMergeCurves: false,
      canReleaseCompoundPath: false,
      canSeparateCurves: false,
      clippingAction: null,
      selectedNodeType: "shape",
      selectionKind: "single",
      snappingEnabled: true,
      vectorStyle: null,
    });

    expect(getPixelSelectionCommandState(editor)).toEqual({
      "edit.fill": false,
      "edit.transform": false,
      "image.brightness": false,
      "image.hue": false,
      "image.levels": false,
      "image.crop": false,
      "select.all": false,
      "select.color-range": false,
      "select.deselect": false,
      "select.inverse": false,
      "select.load": false,
      "select.modify.border": false,
      "select.modify.contract": false,
      "select.modify.expand": false,
      "select.modify.feather": false,
      "select.modify.smooth": false,
      "select.quick-mask": false,
      "select.reselect": false,
      "select.save": false,
      "select.subject": false,
      "select.transform": false,
    });
  });

  test("enables compound path commands for a selected vector with eligible child paths", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      {
        id: "vector-node",
        name: "Vector",
        parentId: "root",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
        type: "vector",
        visible: true,
      },
      {
        closed: true,
        appearance: createSolidAppearance({
          fill: "#ff0000",
          stroke: "#000000",
          strokeWidth: 3,
        }),
        fillRule: "evenodd",
        id: "vector-node-path-1",
        parentId: "vector-node",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -40, y: -40 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 40, y: -40 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 40, y: 40 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -40, y: 40 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 200,
          y: 200,
        },
        type: "path",
        visible: true,
      },
      {
        closed: true,
        appearance: createSolidAppearance({
          fill: "#ff0000",
          stroke: "#000000",
          strokeWidth: 3,
        }),
        fillRule: "evenodd",
        id: "vector-node-path-2",
        parentId: "vector-node",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -20, y: -20 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 20, y: -20 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 20, y: 20 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -20, y: 20 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 200,
          y: 200,
        },
        type: "path",
        visible: true,
      },
    ] as never);

    editor.selection.select("vector-node");

    expect(getDesktopAppMenuState(editor, ["vector-node"])).toMatchObject({
      compoundOperation: null,
      canMakeCompoundPath: true,
      canReleaseCompoundPath: false,
      selectedNodeType: "vector",
    });

    editor.document.paths.makeCompound(["vector-node"]);

    expect(getDesktopAppMenuState(editor, ["vector-node"])).toMatchObject({
      compoundOperation: {
        enabled: true,
        isMixed: false,
        value: "unite",
      },
      canMakeCompoundPath: false,
      canReleaseCompoundPath: true,
      selectedNodeType: "vector",
    });

    editor.document.paths.setComposition("vector-node", "subtract");

    expect(getDesktopAppMenuState(editor, ["vector-node"])).toMatchObject({
      compoundOperation: {
        enabled: true,
        isMixed: false,
        value: "subtract",
      },
    });

    editor.tools.pathEditing.start("vector-node");

    expect(getDesktopAppMenuState(editor, editor.selection.ids)).toMatchObject({
      compoundOperation: {
        enabled: true,
        isMixed: false,
        value: "subtract",
      },
    });
  });
});
