import type { Editor } from "@punchpress/engine";
import { useEffect, useMemo, useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { encodeImage } from "./artboard-image-export";
import {
  type ExportJob,
  type ExportSettings,
  type ExportRow,
  planExports,
  validDpi,
} from "./export-plan";
import { saveExportBatch } from "./save-export-batch";
import { saveFileAs } from "./save-file-as";
import { useExportPreview } from "./use-export-preview";
import type { ExportSources } from "./use-export-sources";

interface PreparedFile extends ExportJob {
  blob: Blob;
}

type Artwork = { svg: string; width: number; height: number };
interface Request {
  jobs: ExportJob[];
  image: Artwork;
  settings: ExportSettings;
  transparent: boolean;
}
const encodeFiles = async (
  editor: Editor,
  request: Request,
  signal: AbortSignal
) => {
  const { jobs, image, settings, transparent } = request;
  let artwork = image;
  let source = jobs[0].source;
  const files: PreparedFile[] = [];
  for (const job of jobs) {
    signal.throwIfAborted();
    if (source !== job.source) {
      source = job.source;
      artwork = await editor.document.exportLayers(source.ids, { transparent });
      signal.throwIfAborted();
    }
    const blob =
      settings.format === "svg"
        ? new Blob([artwork.svg], { type: "image/svg+xml" })
        : await encodeImage(artwork.svg, settings.format, job, {
            ...settings,
            dpi: Number(settings.dpi),
          });
    files.push({ ...job, blob });
  }
  return files;
};

const usePreparedFiles = (request: Request | null) => {
  const editor = useEditor();
  const [state, setState] = useState<{
    request: Request;
    files?: PreparedFile[];
    error?: string;
  }>();
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      encodeFiles(editor, request, controller.signal)
        .then((files) => {
          if (!controller.signal.aborted) setState({ request, files });
        })
        .catch((error) => {
          if (!controller.signal.aborted)
            setState({
              request,
              error:
                error instanceof Error
                  ? error.message
                  : "Could not prepare export.",
            });
        });
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [editor, request]);
  return state?.request === request ? state : undefined;
};

export const useExportFiles = (
  sources: ExportSources,
  settings: ExportSettings,
  rows: ExportRow[]
) => {
  const { targets, reference, hasBackground } = sources;
  const transparent =
    settings.transparent && settings.format !== "jpg" && hasBackground;
  const { image, error, sourceSize } = useExportPreview(
    reference.ids,
    transparent
  );
  const size = reference.size ?? sourceSize;
  const jobs = useMemo(
    () => (size ? planExports(targets, size, rows, settings.format) : null),
    [targets, size, rows, settings.format]
  );
  const request = useMemo(
    () =>
      image &&
      jobs?.length &&
      (settings.format === "svg" || validDpi(settings.dpi))
        ? { image, jobs, settings, transparent }
        : null,
    [image, jobs, settings, transparent]
  );
  const prepared = usePreparedFiles(request);
  const issue = !targets.length
    ? "Choose at least one frame."
    : (error ?? prepared?.error);
  return { size, image, jobs, issue, files: prepared?.files };
};
export type ExportFiles = ReturnType<typeof useExportFiles>;

export const savePreparedFiles = async (
  files: PreparedFile[],
  format: ExportSettings["format"]
) => {
  if (files.length > 1) {
    const result = await saveExportBatch(files);
    if (result === "downloads")
      return "Requested " + files.length + " downloads";
    return result ? "Exported " + files.length + " files" : null;
  }
  const file = files[0];
  const result = await saveFileAs({
    baseName: file.fileName.slice(0, -format.length - 1),
    formats: [format],
    encode: () => Promise.resolve(file.blob),
  });
  return result ? "Exported " + result.fileName : null;
};
