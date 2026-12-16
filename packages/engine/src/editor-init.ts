import {
  createLocalFontDescriptor,
  createPunchStore,
  DEFAULT_LOCAL_FONT,
  DEFAULT_PAGE_ID,
  DOCUMENT_RECORD_ID,
  DocumentRecordType,
  getLocalFontId,
  PageRecordType,
  type PunchRecord,
} from "@punchpress/punch-schema";
import { MAIN_LANE } from "@punchpress/store";
import {
  getReachableMasks,
  MaskSurfaces,
} from "./appearance/masks/mask-surfaces";
import { registerCommentAnchorLifecycle } from "./collaboration/comments/anchor-lifecycle";
import { registerCommentUiSync } from "./collaboration/comments/comment-ui-state";
import { RasterCheckpoints } from "./collaboration/raster-checkpoints";
import { UI_ACCENT } from "./constants";
import { AssetManager } from "./document/assets/asset-manager";
import { NodeProjection } from "./document/records/node-projection";
import { createEditorStore } from "./document/state/store/create-editor-store";
import type { Editor } from "./editor";
import type { EditorOptions } from "./editor-types";
import { HistoryManager } from "./history/history-manager";
import { FontManager } from "./nodes/fonts/font-manager";
import { GeometryManager } from "./nodes/managers/geometry-manager";
import { NodeTreeManager } from "./nodes/managers/node-tree-manager";
import { VectorRenderSurfaceManager } from "./nodes/managers/vector-render-surface-manager";
import { PixelSelectionManager } from "./raster/pixel-selection/pixel-selection-manager";
import { BrushTool } from "./tools/brush/brush-tool";
import { BucketTool } from "./tools/brush/bucket-tool";
import { RasterStrokeRuntime } from "./tools/brush/raster-stroke-runtime";
import { CommentTool } from "./tools/comment/comment-tool";
import { HandTool } from "./tools/hand/hand-tool";
import { NodeTool } from "./tools/node/node-tool";
import { PenTool } from "./tools/pen/pen-tool";
import { PointerTool } from "./tools/select/pointer-tool";
import { ColorRangeSamplerTool } from "./tools/selection/color-range-sampler-tool";
import { LassoTool } from "./tools/selection/lasso-tool";
import { MagicWandTool } from "./tools/selection/magic-wand-tool";
import { MarqueeTool } from "./tools/selection/marquee-tool";
import { QuickSelectionTool } from "./tools/selection/quick-selection-tool";
import { ShapeTool } from "./tools/shape/shape-tool";
import { TextTool } from "./tools/text/text-tool";
import type { Tool } from "./tools/tool";
import {
  createContinuousZoomState,
  isEditingStoreChange,
} from "./viewport/continuous-zoom";

let editorCount = 0;

export const initializeEditorInstance = (
  editor: Editor,
  {
    accent = UI_ACCENT,
    assets = null,
    commentAuthor = { id: "local", name: "You" },
    fontFaces = [],
    initialZoom = 1,
    pixelSelectionHost = null,
    rasterSurface = null,
  }: EditorOptions = {}
) => {
  editorCount += 1;
  editor.id = `pp-editor-${editorCount}`;
  editor.changeListeners = new Set();
  editor.accent = accent;
  editor.commentAuthor = commentAuthor;
  editor.availableFonts = [];
  editor.bakedVisualsByNodeId = new Map();
  editor.container = null;
  editor.bundledFonts = [];
  editor.projectFonts = [];
  editor.defaultFont = createLocalFontDescriptor(DEFAULT_LOCAL_FONT);
  editor.getInitialLocalFontCatalog = null;
  editor.lastUsedFont = null;
  editor.nodeElements = new Map();
  editor.nodeTransformElements = new Map();
  editor.viewerRef = null;
  editor.hostRef = null;
  editor.persistLastUsedFont = null;
  editor.pendingDocumentFit = false;
  editor.pendingViewportFocusFrame = null;
  editor.requestLocalFontCatalog = null;
  editor.viewportFocusRequest = 0;
  editor.store = createPunchStore();
  editor.store.put([
    DocumentRecordType.create({ id: DOCUMENT_RECORD_ID }),
    PageRecordType.create({ id: DEFAULT_PAGE_ID }),
  ]);
  editor.assets = new AssetManager({
    assetStore: assets,
    onResolved: () => editor.document.syncNodesFromStore({ force: true }),
    store: editor.store,
    writeWithoutHistory: (write) => editor.run(write, { history: "ignore" }),
  });
  editor.projection = new NodeProjection((asset) =>
    editor.assets.getSrc(asset)
  );
  editor.isWritingNodes = false;
  editor.sessionStore = createEditorStore({
    initialZoom,
    resolveDefaultFont: () => editor.defaultFont,
    writeNodes: (nodes) => editor.document.writeNodes(nodes),
  });
  editor.store.listen(() => {
    if (!editor.isWritingNodes) {
      editor.document.syncNodesFromStore();
    }

    editor.notifyDirtyStateChanged();
  });
  editor.viewportState = { ...editor.getState().viewport };
  editor.sessionStore.subscribe((state, previous) => {
    if (state.nodes !== previous.nodes) editor.document.design.syncCover();
    editor.notifyChange();
  });
  editor.continuousZoomState = createContinuousZoomState();
  editor.sessionStore.subscribe((state, previousState) => {
    if (
      editor.continuousZoomState.active &&
      isEditingStoreChange(state, previousState)
    ) {
      editor.viewport.interruptContinuousZoom("edit");
    }
  });
  editor.fonts = new FontManager({
    fontFaces,
    getProtectedFontIds: () => {
      const ids = new Set<string>();
      for (const node of editor.nodes.all) {
        if (node.type === "text") {
          ids.add(getLocalFontId(node.font));
        }
      }
      return ids;
    },
    onChange: (changedFontId) => {
      if (
        !changedFontId ||
        editor.nodes.all.some(
          (node) =>
            node.type === "text" && getLocalFontId(node.font) === changedFontId
        )
      ) {
        editor.sessionStore.getState().bumpFontRevision();
      }
      if (
        changedFontId &&
        editor.nodes.fonts.isAuditioningFont(changedFontId)
      ) {
        editor.selection.preview.notifyInteractionChanged();
      }
    },
  });
  editor.geometry = new GeometryManager(editor.fonts);
  editor.nodeTree = new NodeTreeManager();
  editor.vectorRenderSurfaces = new VectorRenderSurfaceManager();
  editor.rasterSurface = rasterSurface;
  editor.rasterAspectRatioLocks = new Map();
  editor.rasterResizeOperations = new Map();
  editor.rasterResizeStates = new Map();
  editor.rasterStrokeRuntime = new RasterStrokeRuntime(editor);
  editor.pixelSelection = new PixelSelectionManager(
    editor,
    new ColorRangeSamplerTool(editor)
  );
  editor.pixelSelectionHost = pixelSelectionHost;
  editor.maskSurfaces = new MaskSurfaces();
  editor.rasterCheckpoints = new RasterCheckpoints(editor);
  editor.toolRegistry = new Map<string, Tool>([
    ["pointer", new PointerTool(editor)],
    ["bucket", new BucketTool(editor)],
    ["brush", new BrushTool(editor, editor.rasterStrokeRuntime, "paint")],
    ["eraser", new BrushTool(editor, editor.rasterStrokeRuntime, "erase")],
    ["node", new NodeTool(editor)],
    ["hand", new HandTool(editor)],
    ["marquee", new MarqueeTool(editor)],
    ["lasso", new LassoTool(editor)],
    ["magicWand", new MagicWandTool(editor)],
    ["quickSelection", new QuickSelectionTool(editor)],
    ["pen", new PenTool(editor)],
    ["shape", new ShapeTool(editor)],
    ["text", new TextTool(editor)],
    ["comment", new CommentTool(editor)],
  ]);
  editor.commentAnchors = registerCommentAnchorLifecycle(editor);
  registerCommentUiSync(editor);
  editor.editingHistoryMark = null;
  editor.lastPasteCount = 0;
  editor.lastPasteKey = null;
  editor.unsubscribe = null;
  editor.localFontCatalogPromise = null;
  editor.interactionPreviewListeners = new Set();
  editor.interactionPreviewRevision = 0;
  editor.selectionDragPreviewListeners = new Set();
  editor.dirtyStateListeners = new Set();
  editor.selectionDragPreviewRevision = 0;
  editor.pathEditingPreviewListeners = new Set();
  editor.pathEditingPreviewRevision = 0;
  editor.selectionColorPreviewState = null;
  editor.placementSurfaceListeners = new Set();
  editor.pointerPoint = null;
  editor.pointerListeners = new Set();
  editor.viewportApplyDepth = 0;
  editor.viewportGestureActive = false;
  editor.viewportHeld = false;
  editor.viewportPresentationListeners = new Set();
  editor.viewportPresentationRevision = 0;
  editor.documentHistoryListeners = new Set();
  editor.historyManager = new HistoryManager<PunchRecord>({
    onChange: () => {
      for (const listener of editor.documentHistoryListeners) {
        listener();
      }
      editor.notifyDirtyStateChanged();
      editor.maskSurfaces.retain(() =>
        getReachableMasks([
          ...Object.values(editor.store.getRecords()),
          ...editor.historyManager.getRecordedRecords(),
        ])
      );
    },
    shouldRecord: (record) =>
      editor.store.schema.getType(record.typeName)?.lane === MAIN_LANE,
    store: editor.store,
  });
  editor.savedCheckpoint = editor.document.createSaveCheckpoint();
  editor.onViewportChange = null;
  editor.selectionBoundsCache = null;
  editor.selectionPropertiesSnapshotCache = null;
  editor.selectionDragPreviewState = null;
  editor.pathEditingPreviewState = null;
};
