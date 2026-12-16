import type { DesignDocument, Frame, Surface } from "@punchpress/design-format";
import { ROOT_PARENT_ID, type NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { createId } from "../../nodes";
import { bucketNodesByTopLevelRoot } from "../svg-document/frame-node-buckets";
import {
  openDesignWorkspace,
  pasteboardWithComments,
  previewSource,
  writeSurface,
} from "./design-workspace";

let designFormatPromise: Promise<
  typeof import("@punchpress/design-format")
> | null = null;

const loadDesignFormat = () => {
  designFormatPromise ??= import("@punchpress/design-format").catch((error) => {
    designFormatPromise = null;
    throw error;
  });
  return designFormatPromise;
};

type RenderPreview = (svg: string) => Promise<Uint8Array | null>;

const rememberSource = (
  document: DesignDocument,
  nodes: readonly NodeDocument[],
  effects: readonly unknown[]
) => {
  const beforeByFrameId = bucketNodesByTopLevelRoot(nodes).nodesByRootId;
  let cachedAfterNodes: readonly NodeDocument[] | null = null;
  let cachedAfterByFrameId: Map<string, NodeDocument[]> | null = null;

  const getAfterByFrameId = (currentNodes: readonly NodeDocument[]) => {
    if (cachedAfterNodes !== currentNodes || !cachedAfterByFrameId) {
      cachedAfterNodes = currentNodes;
      cachedAfterByFrameId =
        bucketNodesByTopLevelRoot(currentNodes).nodesByRootId;
    }
    return cachedAfterByFrameId;
  };

  return {
    document,
    unchanged: (id: string, editor: Editor) => {
      const current = editor.historyManager.getAppliedEffects();
      if (
        current.length !== effects.length ||
        current.some((effect, i) => effect !== effects[i])
      )
        return false;
      const before = beforeByFrameId.get(id) ?? [];
      const after = getAfterByFrameId(editor.nodes.all).get(id) ?? [];
      return (
        before.length === after.length &&
        before.every((node, i) => node === after[i])
      );
    },
  };
};

export const createDesignApi = (editor: Editor) => {
  let id = createId();
  let coverFrameId: string | undefined;
  let source: ReturnType<typeof rememberSource> | undefined;
  const isFrame = (node: NodeDocument) =>
    node.type === "artboard" && node.parentId === ROOT_PARENT_ID;
  return {
    get coverFrameId() {
      return coverFrameId;
    },
    reset() {
      id = createId();
      coverFrameId = undefined;
      source = undefined;
    },
    syncCover() {
      const nodes = editor.nodes.all;
      if (!nodes.some((node) => node.id === coverFrameId && isFrame(node)))
        coverFrameId = nodes.find(isFrame)?.id;
    },
    setCover(frameId: string) {
      if (frameId === coverFrameId) return;
      if (
        !editor.nodes.all.some((node) => isFrame(node) && node.id === frameId)
      )
        throw new Error("Select a frame for the thumbnail.");
      coverFrameId = frameId;
      editor.notifyDirtyStateChanged();
      for (const listener of editor.documentHistoryListeners) listener();
    },
    warm() {
      void loadDesignFormat().catch((error: unknown) => {
        console.warn("[design-format] background prefetch failed", error);
      });
    },
    async load(bytes: Uint8Array) {
      const { readDesign } = await loadDesignFormat();
      const document = await readDesign(bytes);
      const result = await editor.document.loadFolderWorkspace(
        openDesignWorkspace(document)
      );
      if (result.empty) throw new Error("Missing design manifest.");
      id = document.design.id;
      coverFrameId = document.design.coverFrameId;
      source = rememberSource(
        document,
        editor.nodes.all,
        editor.historyManager.getAppliedEffects()
      );
      editor.document.markSaved();
      return result;
    },
    async save(
      name: string,
      renderPreview?: RenderPreview,
      publish?: {
        frameIds: readonly string[];
        render: (frame: Frame) => Promise<Uint8Array>;
      }
    ) {
      const selected = publish ? new Set(publish.frameIds) : null;
      const initial = editor.nodes.all;
      const designId = id;
      const history = editor.historyManager.getAppliedEffects();
      const cover = coverFrameId;
      const previousDocument = source?.document;
      const previousFrameById = new Map(
        previousDocument?.design.frames.map((entry) => [entry.id, entry])
      );
      const reusableFrameBytes = new Map<string, Uint8Array>();
      if (source) {
        for (const node of initial) {
          if (!isFrame(node)) continue;
          const previous = previousFrameById.get(node.id);
          const bytes = previous && source.document.files.get(previous.source);
          if (bytes && source.unchanged(node.id, editor)) {
            reusableFrameBytes.set(node.id, bytes);
          }
        }
      }
      const cachedPreview =
        cover &&
        reusableFrameBytes.has(cover) &&
        previousDocument?.preview?.frameId === cover
          ? previousDocument.preview
          : undefined;
      const skipFrameIds = new Set(reusableFrameBytes.keys());
      if (cover && renderPreview && !cachedPreview) skipFrameIds.delete(cover);
      const bundle = await editor.document.buildFolderWorkspaceAsync(
        skipFrameIds.size > 0 ? { skipFrameIds } : undefined
      );
      const files = new Map<string, Uint8Array>();
      const retain = (path?: string) => {
        if (!path) return;
        const bytes = previousDocument?.files.get(path);
        if (bytes) files.set(path, bytes);
      };
      const frames = bundle.manifest.frames.map(
        ({ file, background, ...frame }): Frame => {
          const previous = previousFrameById.get(frame.id);
          const path = "frames/frame-" + frame.id + ".svg";
          retain(previous?.original);
          const bytes = reusableFrameBytes.get(frame.id);
          if (previous && bytes) {
            for (const image of previous.images ?? []) retain(image);
            for (const font of previous.fonts ?? []) retain(font);
            files.set(path, bytes);
            if (selected && !selected.has(frame.id)) {
              return {
                ...previous,
                source: path,
                render: undefined,
                outputs: undefined,
              };
            }
            retain(previous.render);
            for (const output of previous.outputs ?? []) retain(output.file);
            return { ...previous, source: path };
          }
          const surface = writeSurface(
            files,
            bundle,
            path,
            bundle.frameSvgs.get(file)!
          );
          return {
            ...frame,
            ...surface,
            background: background ?? undefined,
            original: previous?.original,
            baseRevision: previous?.baseRevision,
          };
        }
      );
      if (publish && selected) {
        if (
          !selected.size ||
          frames.filter((frame) => selected.has(frame.id)).length !==
            selected.size
        )
          throw new Error("Choose existing top-level frames to send.");
        for (const frame of frames) {
          if (!selected.has(frame.id) || frame.render) continue;
          frame.render = "renders/frame-" + frame.id + ".png";
          files.set(frame.render, await publish.render(frame));
        }
      }
      const pasteboardSvg = pasteboardWithComments(bundle);
      const pasteboard: Surface | undefined = pasteboardSvg
        ? writeSurface(files, bundle, "frames/pasteboard.svg", pasteboardSvg)
        : undefined;
      const coverEntry = bundle.manifest.frames.find(
        (frame) => frame.id === cover
      );
      const coverSvg = coverEntry && bundle.frameSvgs.get(coverEntry.file);
      const preview =
        cachedPreview ??
        (cover && coverSvg && renderPreview
          ? await renderPreview(previewSource(coverSvg, bundle.assets)).then(
              (png) => (png ? { frameId: cover, bytes: png } : undefined)
            )
          : undefined);
      const current = editor.nodes.all;
      const effects = editor.historyManager.getAppliedEffects();
      const unchangedDuringSave =
        id === designId &&
        cover === coverFrameId &&
        initial.length === current.length &&
        initial.every((node, index) => node === current[index]) &&
        history.length === effects.length &&
        history.every((effect, index) => effect === effects[index]);
      if (publish && !unchangedDuringSave)
        throw new Error("The design changed during export. Send it again.");
      const nextDocument: DesignDocument = {
        design: {
          id: designId,
          name,
          format: "design",
          version: 1,
          coverFrameId: cover,
          frames,
          pasteboard,
        },
        files,
        preview,
      };
      const { writeDesign } = await loadDesignFormat();
      const encoded = await writeDesign(nextDocument);
      if (!publish && unchangedDuringSave) {
        source = rememberSource(nextDocument, current, effects);
      }
      return encoded;
    },
  };
};
