import {
  readDesign,
  writeDesign,
  type DesignDocument,
  type Frame,
  type Surface,
} from "@punchpress/design-format";
import { ROOT_PARENT_ID, type NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { createId, getSubtreeNodeIds } from "../../nodes";
import {
  openDesignWorkspace,
  pasteboardWithComments,
  previewSource,
  writeSurface,
} from "./design-workspace";

type RenderPreview = (svg: string) => Promise<Uint8Array | null>;

const frameNodes = (nodes: readonly NodeDocument[], id: string) => {
  const ids = new Set(getSubtreeNodeIds(nodes, id));
  return nodes.filter((node) => ids.has(node.id));
};

const rememberSource = (document: DesignDocument, editor: Editor) => {
  const nodes = editor.nodes.all;
  const effects = editor.historyManager.getAppliedEffects();
  return {
    document,
    unchanged: (id: string) => {
      const current = editor.historyManager.getAppliedEffects();
      if (
        current.length !== effects.length ||
        current.some((effect, i) => effect !== effects[i])
      )
        return false;
      const before = frameNodes(nodes, id);
      const after = frameNodes(editor.nodes.all, id);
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
    async load(bytes: Uint8Array) {
      const document = await readDesign(bytes);
      const result = await editor.document.loadFolderWorkspace(
        openDesignWorkspace(document)
      );
      if (result.empty) throw new Error("Missing design manifest.");
      id = document.design.id;
      coverFrameId = document.design.coverFrameId;
      source = rememberSource(document, editor);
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
      const initial = publish ? editor.nodes.all : undefined;
      const designId = id;
      const history = editor.historyManager.getAppliedEffects();
      const cover = coverFrameId;
      const bundle = await editor.document.buildFolderWorkspaceAsync();
      const files = new Map<string, Uint8Array>();
      const retain = (path?: string) => {
        if (!path) return;
        const bytes = source?.document.files.get(path);
        if (bytes) files.set(path, bytes);
      };
      const frames = bundle.manifest.frames.map(
        ({ file, background, ...frame }): Frame => {
          const previous = source?.document.design.frames.find(
            (entry) => entry.id === frame.id
          );
          const path = "frames/frame-" + frame.id + ".svg";
          retain(previous?.original);
          if (previous && source?.unchanged(frame.id)) {
            for (const image of previous.images ?? []) retain(image);
            for (const font of previous.fonts ?? []) retain(font);
            files.set(path, source.document.files.get(previous.source)!);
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
      const png =
        coverSvg && renderPreview
          ? await renderPreview(previewSource(coverSvg, bundle.assets))
          : undefined;
      const preview =
        cover && png
          ? { frameId: cover, bytes: png }
          : source &&
              source.document.preview?.frameId === cover &&
              cover &&
              source.unchanged(cover)
            ? source.document.preview
            : undefined;
      if (initial) {
        const current = editor.nodes.all;
        const effects = editor.historyManager.getAppliedEffects();
        if (
          id !== designId ||
          cover !== coverFrameId ||
          initial.length !== current.length ||
          initial.some((node, index) => node !== current[index]) ||
          history.length !== effects.length ||
          history.some((effect, index) => effect !== effects[index])
        )
          throw new Error("The design changed during export. Send it again.");
      }
      return writeDesign({
        design: {
          id,
          name,
          format: "design",
          version: 1,
          coverFrameId: cover,
          frames,
          pasteboard,
        },
        files,
        preview,
      });
    },
  };
};
