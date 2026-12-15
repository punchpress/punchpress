import type { ExportJob, ExportSettings, ExportSource } from "./export-plan";
import type { ExportSession, PrepareJobRetention } from "./export-session";
import { saveExportBatch } from "./save-export-batch";
import { saveFileAs } from "./save-file-as";

export const CONTINUOUS_DEBOUNCE_MS = 120;
const LARGE_IMAGE_PIXELS = 4_000_000;

export interface ExportPlanSignature {
  colorSpace: ExportSettings["colorSpace"];
  format: ExportSettings["format"];
  resampling: ExportSettings["resampling"];
  rowCount: number;
  targetsKey: string;
  transparent: boolean;
}

export const isSourceTransparent = (
  source: ExportSource,
  transparent: boolean
) => transparent && source.hasBackground;

const yieldToMain = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 0));

const nextFrame = () =>
  new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
      return;
    }
    setTimeout(resolve, 0);
  });

const runConcurrent = async <T>(
  items: readonly T[],
  concurrency: number,
  signal: AbortSignal,
  worker: (item: T) => Promise<void>
) => {
  let cursor = 0;
  const runWorker = async () => {
    while (cursor < items.length) {
      if (signal.aborted) return;
      const item = items[cursor];
      cursor += 1;
      await yieldToMain();
      if (signal.aborted) return;
      await worker(item);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, runWorker)
  );
};

export const getPrepareDelayKind = (
  prev: ExportPlanSignature | null,
  current: ExportPlanSignature,
  allHaveRaw: boolean,
  format: ExportSettings["format"]
): "none" | "frame" | "debounce" => {
  if (format === "svg" || allHaveRaw) return "none";
  if (!prev) return "frame";
  if (
    prev.format !== current.format ||
    prev.transparent !== current.transparent ||
    prev.resampling !== current.resampling ||
    prev.colorSpace !== current.colorSpace ||
    prev.targetsKey !== current.targetsKey ||
    prev.rowCount !== current.rowCount
  ) {
    return "none";
  }
  return "debounce";
};

export const prepareBatchThumbnails = async (
  session: ExportSession,
  targets: readonly ExportSource[],
  transparent: boolean,
  signal: AbortSignal,
  onReady: () => void
) => {
  for (const frame of targets) {
    if (signal.aborted) return;
    const frameTransparent = isSourceTransparent(frame, transparent);
    if (!session.getCachedThumbnail(frame, frameTransparent)) {
      await yieldToMain();
      if (signal.aborted) return;
      await session
        .getThumbnail(frame, frameTransparent)
        .catch(() => undefined);
      if (!signal.aborted) onReady();
    }
  }
};

export const runProgressiveExport = async ({
  activeJob,
  batch,
  delayKind,
  missing,
  onProgress,
  retention,
  session,
  settings,
  signal,
  targets,
  transparent,
}: {
  activeJob?: ExportJob;
  batch: boolean;
  delayKind: "none" | "frame" | "debounce";
  missing: readonly ExportJob[];
  onProgress: () => void;
  retention: PrepareJobRetention;
  session: ExportSession;
  settings: ExportSettings;
  signal: AbortSignal;
  targets: readonly ExportSource[];
  transparent: boolean;
}) => {
  if (delayKind === "frame") await nextFrame();
  if (signal.aborted) return;

  const prioritized =
    activeJob && missing.includes(activeJob)
      ? [activeJob, ...missing.filter((job) => job !== activeJob)]
      : missing;

  const prepareOne = async (job: ExportJob) => {
    await session.prepareJob(
      job,
      settings,
      isSourceTransparent(job.source, transparent),
      retention
    );
    if (!signal.aborted) onProgress();
  };

  await prepareOne(prioritized[0]);
  if (signal.aborted) return;

  const rest = prioritized.slice(1);
  if (rest.length > 0) {
    const hasLarge = rest.some(
      (job) => job.width * job.height > LARGE_IMAGE_PIXELS
    );
    await runConcurrent(rest, hasLarge ? 2 : 4, signal, prepareOne);
  }

  if (batch && !signal.aborted) {
    await prepareBatchThumbnails(
      session,
      targets,
      transparent,
      signal,
      onProgress
    );
  }
};

export const saveExportJobs = async ({
  jobs,
  retention,
  session,
  settings,
  transparent,
}: {
  jobs: readonly ExportJob[];
  retention: PrepareJobRetention;
  session: ExportSession;
  settings: ExportSettings;
  transparent: boolean;
}) => {
  const getBlob = (job: ExportJob) =>
    session.prepareJob(
      job,
      settings,
      isSourceTransparent(job.source, transparent),
      retention
    );

  if (jobs.length > 1) {
    const result = await saveExportBatch(
      jobs.map((job) => ({
        fileName: job.fileName,
        getBlob: () => getBlob(job),
      }))
    );
    if (result === "downloads")
      return "Requested " + jobs.length + " downloads";
    return result ? "Exported " + jobs.length + " files" : null;
  }

  const job = jobs[0];
  const result = await saveFileAs({
    baseName: job.fileName.slice(0, -settings.format.length - 1),
    formats: [settings.format],
    encode: () => getBlob(job),
  });
  return result ? "Exported " + result.fileName : null;
};
