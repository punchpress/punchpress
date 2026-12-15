import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { getJobBlobKey, getRawJobKey } from "./export-cache-utils";
import {
  type ExportJob,
  type ExportRow,
  type ExportSettings,
  type ExportSource,
  planExports,
  validDpi,
} from "./export-plan";
import {
  CONTINUOUS_DEBOUNCE_MS,
  type ExportPlanSignature,
  getPrepareDelayKind,
  isSourceTransparent,
  prepareBatchThumbnails,
  runProgressiveExport,
  saveExportJobs,
} from "./export-scheduler";
import {
  createExportSession,
  type PrepareJobRetention,
} from "./export-session";
import type { ExportSources } from "./use-export-sources";

export interface PreparedFile extends ExportJob {
  blob: Blob;
}

export const useExportFiles = (
  sources: ExportSources,
  settings: ExportSettings,
  rows: ExportRow[],
  activeRowId: number
) => {
  const editor = useEditor();
  const session = useMemo(() => createExportSession(editor), [editor]);
  const [, setTick] = useState(0);
  const [artworkError, setArtworkError] = useState<string>();
  const [prepareError, setPrepareError] = useState<{
    key: string;
    message: string;
  }>();
  const prevPlanRef = useRef<ExportPlanSignature | null>(null);
  const bump = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => () => session.clear(), [session]);

  const { active, batch, hasBackground, reference, targets } = sources;
  const transparent =
    settings.transparent && settings.format !== "jpg" && hasBackground;
  const activeTransparent = isSourceTransparent(active, transparent);
  const referenceTransparent = isSourceTransparent(reference, transparent);

  const activeArtwork = session.getCachedArtwork(active, activeTransparent);
  const referenceArtwork =
    session.getCachedArtwork(reference, referenceTransparent) ??
    session.getCachedArtwork(reference, !referenceTransparent);

  useEffect(() => {
    let disposed = false;
    setArtworkError(undefined);
    const loads: Promise<unknown>[] = [
      session.getArtwork(active, activeTransparent),
    ];
    if (reference !== active && !reference.size) {
      loads.push(session.getArtwork(reference, referenceTransparent));
    }
    Promise.all(loads)
      .then(() => {
        if (!disposed) bump();
      })
      .catch((error) => {
        if (!disposed) {
          setArtworkError(
            error instanceof Error
              ? error.message
              : "Could not prepare the export."
          );
        }
      });
    return () => {
      disposed = true;
    };
  }, [
    active,
    activeTransparent,
    bump,
    reference,
    referenceTransparent,
    session,
  ]);

  const size = reference.size ?? referenceArtwork;
  const jobs = useMemo(
    () => (size ? planExports(targets, size, rows, settings.format) : null),
    [targets, size, rows, settings.format]
  );

  const raster = settings.format !== "svg";
  const activeJob = useMemo(
    () =>
      jobs?.find(
        (job) => job.source === active && (!raster || job.rowId === activeRowId)
      ),
    [active, activeRowId, jobs, raster]
  );

  const retention = useMemo<PrepareJobRetention>(() => {
    const blobKeys = new Set<string>();
    const rawKeys = new Set<string>();
    if (jobs) {
      for (const job of jobs) {
        const t = isSourceTransparent(job.source, transparent);
        blobKeys.add(getJobBlobKey(job, settings, t));
        rawKeys.add(getRawJobKey(job, settings, t));
      }
    }
    return { blobKeys, rawKeys };
  }, [jobs, settings, transparent]);

  const canPrepare = Boolean(
    jobs?.length && (!raster || validDpi(settings.dpi))
  );
  const requestKey =
    canPrepare && jobs
      ? jobs
          .map((job) =>
            getJobBlobKey(
              job,
              settings,
              isSourceTransparent(job.source, transparent)
            )
          )
          .join("\n")
      : "";

  const blobs =
    jobs && canPrepare
      ? jobs.map((job) =>
          session.getCachedBlob(
            job,
            settings,
            isSourceTransparent(job.source, transparent)
          )
        )
      : undefined;

  const files: PreparedFile[] | undefined =
    jobs && blobs && blobs.every((blob): blob is Blob => Boolean(blob))
      ? jobs.map((job, index) => ({ ...job, blob: blobs[index] }))
      : undefined;

  useEffect(() => {
    if (!(canPrepare && jobs?.length)) return;

    const missing = jobs.filter(
      (job) =>
        !session.getCachedBlob(
          job,
          settings,
          isSourceTransparent(job.source, transparent)
        )
    );
    const currentPlan: ExportPlanSignature = {
      colorSpace: settings.colorSpace,
      format: settings.format,
      resampling: settings.resampling,
      rowCount: rows.length,
      targetsKey: targets.map((item) => item.ids.join(",")).join("|"),
      transparent,
    };

    const controller = new AbortController();
    const { signal } = controller;

    if (missing.length === 0) {
      prevPlanRef.current = currentPlan;
      if (batch) {
        void prepareBatchThumbnails(
          session,
          targets,
          transparent,
          signal,
          bump
        );
      }
      return () => controller.abort();
    }

    const allHaveRaw = missing.every((job) =>
      session.hasRawEncoded(
        job,
        settings,
        isSourceTransparent(job.source, transparent)
      )
    );
    const delayKind = getPrepareDelayKind(
      prevPlanRef.current,
      currentPlan,
      allHaveRaw,
      settings.format
    );
    prevPlanRef.current = currentPlan;

    const run = () => {
      runProgressiveExport({
        activeJob,
        batch,
        delayKind,
        missing,
        onProgress: bump,
        retention,
        session,
        settings,
        signal,
        targets,
        transparent,
      }).catch((error) => {
        if (!signal.aborted) {
          setPrepareError({
            key: requestKey,
            message:
              error instanceof Error
                ? error.message
                : "Could not prepare export.",
          });
        }
      });
    };

    let timer: ReturnType<typeof setTimeout> | undefined;
    if (delayKind === "debounce") {
      timer = setTimeout(run, CONTINUOUS_DEBOUNCE_MS);
    } else {
      run();
    }

    return () => {
      if (timer !== undefined) clearTimeout(timer);
      controller.abort();
    };
  }, [
    activeJob,
    batch,
    bump,
    canPrepare,
    jobs,
    requestKey,
    retention,
    rows.length,
    session,
    settings,
    targets,
    transparent,
  ]);

  const activeError =
    prepareError?.key === requestKey ? prepareError.message : undefined;
  const issue = !targets.length
    ? "Choose at least one frame."
    : (artworkError ?? activeError);

  const getThumbnailUrl = (frame: ExportSource) =>
    session.getCachedThumbnail(frame, isSourceTransparent(frame, transparent));

  const save = () =>
    jobs && canPrepare
      ? saveExportJobs({ jobs, retention, session, settings, transparent })
      : Promise.resolve(null);

  return {
    activeJob,
    blobs,
    files,
    getThumbnailUrl,
    image: activeArtwork,
    issue,
    jobs,
    save,
    size,
  };
};
export type ExportFiles = ReturnType<typeof useExportFiles>;
