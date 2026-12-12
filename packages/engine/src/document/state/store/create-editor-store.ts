import {
  canonicalizeTreeOrder,
  createLocalFontDescriptor,
  DEFAULT_LOCAL_FONT,
  type NodeDocument,
} from "@punchpress/punch-schema";
import createStore from "zustand/vanilla";
import { withoutVectorChildEffects } from "../../../appearance/effects/vector-child-effects";
import { withoutOrphanClipFlags } from "../../../appearance/masks/clipping";
import { reconcileMaskSession } from "../../../appearance/masks/mask-target";
import { INITIAL_COMMENT_UI } from "../../../collaboration/comments/comment-ui-state";
import { getRasterBrushPreset } from "../../../raster/brush-preset";
import {
  DEFAULT_BRUSH_SETTINGS,
  normalizeBrushSettings,
} from "../../../tools/brush-settings";
import { DEFAULT_SELECTION_TOOL_SETTINGS } from "../../../tools/selection/selection-tool-settings";
import { createDocumentStoreActions } from "./create-document-store-actions";
import { createEditingStoreActions } from "./create-editing-store-actions";
import { createFontStoreActions } from "./create-font-store-actions";
import { createSelectionStoreActions } from "./create-selection-store-actions";
import type {
  EditorStoreBaseActions,
  EditorStorePatch,
  EditorStoreSet,
  EditorStoreState,
  EditorStoreUpdate,
  FontDescriptorInput,
} from "./editor-store-types";
import { getActiveLayerIdAfterDeletion } from "./node-tree-state";

type EditorStoreValue = EditorStoreState &
  EditorStoreBaseActions &
  ReturnType<typeof createDocumentStoreActions> &
  ReturnType<typeof createEditingStoreActions> &
  ReturnType<typeof createFontStoreActions> &
  ReturnType<typeof createSelectionStoreActions>;

// Session state plus a paint-ordered `nodes` projection of the record store.
// Every `nodes` write goes through `writeNodes`, which commits it to the
// record store and returns the projection to keep.
export const createEditorStore = ({
  initialZoom = 1,
  resolveDefaultFont = undefined,
  writeNodes = (nodes) => nodes,
}: {
  initialZoom?: number;
  resolveDefaultFont?: () => FontDescriptorInput;
  writeNodes?: (nodes: NodeDocument[]) => NodeDocument[];
} = {}) => {
  const getDefaultFont = () => {
    return createLocalFontDescriptor(
      resolveDefaultFont?.() || DEFAULT_LOCAL_FONT
    );
  };

  return createStore<EditorStoreValue>((set) => {
    const setEditorState: EditorStoreSet = (update: EditorStoreUpdate) => {
      set((state) => {
        const patch = withRecordNodes(
          state,
          withCanonicalTreeOrder(
            state,
            typeof update === "function" ? update(state) : update
          ),
          writeNodes
        );

        if (!(patch && typeof patch === "object")) {
          return patch;
        }

        if (
          patch === state ||
          !(
            "activeLayerId" in patch ||
            "nodes" in patch ||
            "selectedNodeIds" in patch
          )
        ) {
          return patch;
        }

        const nodes = patch.nodes || state.nodes;
        const selectedNodeIds = patch.selectedNodeIds || state.selectedNodeIds;
        const requestedActiveLayerId =
          "activeLayerId" in patch
            ? patch.activeLayerId
            : "selectedNodeIds" in patch && selectedNodeIds.length > 0
              ? selectedNodeIds.at(-1)
              : state.activeLayerId;
        const availableNodeIds = new Set(nodes.map((node) => node.id));
        const treeFallbackActiveLayerId =
          "nodes" in patch ? getActiveLayerIdAfterDeletion(state, nodes) : null;
        const activeLayerId =
          (requestedActiveLayerId &&
          availableNodeIds.has(requestedActiveLayerId)
            ? requestedActiveLayerId
            : [...selectedNodeIds]
                .reverse()
                .find((nodeId) => availableNodeIds.has(nodeId))) ||
          treeFallbackActiveLayerId ||
          nodes.at(-1)?.id ||
          null;

        return {
          ...patch,
          activeLayerId,
          ...reconcileMaskSession({ ...state, ...patch, activeLayerId }, nodes),
        };
      });
    };

    return {
      activeLayerId: null,
      activeTool: "pointer",
      brushPresetId: "hard-round",
      brushResizeAnchor: null,
      comments: INITIAL_COMMENT_UI,
      brushSettings: normalizeBrushSettings({}, DEFAULT_BRUSH_SETTINGS),
      eraserPresetId: "hard-round",
      eraserSettings: normalizeBrushSettings({}, DEFAULT_BRUSH_SETTINGS),
      editingNodeId: null,
      editingOriginalText: "",
      editingSelection: { end: 0, start: 0 },
      editingText: "",
      fontCatalogError: "",
      fontCatalogState: "loading",
      fontRevision: 0,
      focusedGroupId: null,
      hoveredNodeId: null,
      isFocused: false,
      isPixelSelectionGestureActive: false,
      isHoveringSuppressed: false,
      isTextPathPositioning: false,
      isSelectionDragging: false,
      isSelectionRotating: false,
      maskTarget: null,
      maskView: null,
      nextShapeKind: "polygon",
      nodes: [],
      pathEditingNodeId: null,
      pathEditingPoint: null,
      pathEditingPoints: [],
      penDirectSelectionModifierPressed: false,
      penPointTypeToggleModifierPressed: false,
      rasterCropSession: null,
      selectedNodeIds: [],
      selectionToolSettings: DEFAULT_SELECTION_TOOL_SETTINGS,
      snapGuides: [],
      snappingEnabled: true,
      spacePressed: false,
      viewport: {
        x: 0,
        y: 0,
        zoom: initialZoom,
      },
      setCommentUi: (patch) => {
        setEditorState((state) => ({
          comments: { ...state.comments, ...patch },
        }));
      },
      setBrushResizeAnchor: (brushResizeAnchor) => {
        setEditorState({ brushResizeAnchor });
      },
      setEditingSelection: (editingSelection) => {
        setEditorState({ editingSelection });
      },
      setSnapGuides: (snapGuides) => {
        setEditorState({ snapGuides });
      },
      setSnappingEnabled: (snappingEnabled) => {
        setEditorState({ snappingEnabled, snapGuides: [] });
      },
      setBrushSettings: (patch, toolId) => {
        setEditorState((state) => ({
          ...(toolId === "eraser" || (!toolId && state.activeTool === "eraser")
            ? {
                eraserSettings: normalizeBrushSettings(
                  patch || {},
                  state.eraserSettings
                ),
              }
            : {
                brushSettings: normalizeBrushSettings(
                  patch || {},
                  state.brushSettings
                ),
              }),
        }));
      },
      selectBrushPreset: (presetId, toolId) => {
        const preset = getRasterBrushPreset(presetId);

        if (!preset) {
          throw new Error(`Unknown Raster Brush preset: ${presetId}`);
        }

        setEditorState((state) => {
          const isEraser =
            toolId === "eraser" || (!toolId && state.activeTool === "eraser");
          const currentSettings = isEraser
            ? state.eraserSettings
            : state.brushSettings;
          const nextSettings = normalizeBrushSettings(
            {
              ...preset.settings,
              color: currentSettings.color,
              seed: currentSettings.seed,
            },
            DEFAULT_BRUSH_SETTINGS
          );

          return isEraser
            ? { eraserPresetId: preset.id, eraserSettings: nextSettings }
            : { brushPresetId: preset.id, brushSettings: nextSettings };
        });
      },
      setPixelSelectionGestureActive: (isPixelSelectionGestureActive) => {
        setEditorState({ isPixelSelectionGestureActive });
      },
      setSelectionToolSettings: (patch) => {
        setEditorState((state) => ({
          selectionToolSettings: { ...state.selectionToolSettings, ...patch },
        }));
      },
      setRasterCropSession: (rasterCropSession) => {
        setEditorState({ rasterCropSession });
      },
      setMaskTarget: (maskTarget) => {
        setEditorState({ maskTarget });
      },
      setMaskView: (maskView) => {
        setEditorState({ maskView });
      },
      ...createDocumentStoreActions(setEditorState, getDefaultFont),
      ...createEditingStoreActions(setEditorState),
      ...createFontStoreActions(setEditorState),
      ...createSelectionStoreActions(setEditorState),
    };
  });
};

const withRecordNodes = (
  state: EditorStoreState,
  patch: EditorStorePatch | EditorStoreState,
  writeNodes: (nodes: NodeDocument[]) => NodeDocument[]
): EditorStorePatch | EditorStoreState => {
  if (
    !(patch && typeof patch === "object" && Array.isArray(patch.nodes)) ||
    patch === state ||
    patch.nodes === state.nodes
  ) {
    return patch;
  }

  return { ...patch, nodes: writeNodes(patch.nodes) };
};

// Every document write keeps each group's descendants contiguous in paint
// order (renderers and export rely on it), drops effects from vector
// children, and unclips layers with no clip base. Canonical arrays pass through
// unchanged, so caches keyed on the nodes array survive.
const withCanonicalTreeOrder = (
  state: EditorStoreState,
  patch: EditorStorePatch | EditorStoreState
): EditorStorePatch | EditorStoreState => {
  if (
    !(patch && typeof patch === "object" && Array.isArray(patch.nodes)) ||
    patch === state ||
    patch.nodes === state.nodes
  ) {
    return patch;
  }

  const nodes = withoutOrphanClipFlags(
    withoutVectorChildEffects(canonicalizeTreeOrder(patch.nodes))
  );

  return nodes === patch.nodes ? patch : { ...patch, nodes };
};

export type EditorStore = ReturnType<typeof createEditorStore>;
