import { LiveFrameBuffer } from "./live-frame-buffer";
import { LiveFrameSummary } from "./live-frame-summary";
import {
  mergeFrameBuckets,
  readNumberMetadata,
  SLOW_FRAME_THRESHOLD_MS,
  toSummary,
  toTimelineAttribution,
  toTimelineScripts,
} from "./performance-metrics";
import type {
  PerformanceFrameSample,
  PerformanceSecondBucket,
  PerformanceSummary,
} from "./performance-types";
import {
  type RuntimeTaskHotspot,
  RuntimeTaskRecorder,
  type RuntimeTaskRun,
} from "./runtime-task-recorder";
import {
  createSlowFrameDiagnostic,
  type PerformanceTimelineEntry,
  type SlowFrameDiagnostic,
} from "./slow-frame-diagnostics";

const MAX_RECENT_FRAMES = 14_400;
const MAX_RECENT_SLOW_FRAMES = 24;
const MAX_RECENT_TIMELINE_ENTRIES = 120;
const SLOW_FRAME_TIMELINE_LOOKBACK_MS = 50;
const SLOW_FRAME_TASK_LOOKBACK_MS = 2000;
const MAX_SLOW_FRAME_TASKS = 6;

export class LivePerformanceStore {
  private readonly liveFrameBuffer =
    new LiveFrameBuffer<PerformanceFrameSample>(MAX_RECENT_FRAMES);
  private readonly liveFrameSummary = new LiveFrameSummary();
  private readonly liveRecentSlowFrameBuffer =
    new LiveFrameBuffer<SlowFrameDiagnostic>(MAX_RECENT_SLOW_FRAMES);
  private readonly liveRecentTimelineEntryBuffer =
    new LiveFrameBuffer<PerformanceTimelineEntry>(MAX_RECENT_TIMELINE_ENTRIES);
  private liveRecentSlowFrames: SlowFrameDiagnostic[] = [];
  private liveRecentSlowFramesDirty = false;
  private readonly liveSecondBuffer =
    new LiveFrameBuffer<PerformanceSecondBucket>(120);
  private liveSecondBuckets: PerformanceSecondBucket[] = [];
  private liveSecondBucketsDirty = false;
  private liveFrames: PerformanceFrameSample[] = [];
  private liveFramesDirty = false;
  private liveSummary: PerformanceSummary = toSummary([]);
  private timelineObserver: PerformanceObserver | null = null;
  private readonly taskRecorder =
    typeof window !== "undefined" ? new RuntimeTaskRecorder(window) : null;

  getLiveFramesSnapshot = () => {
    if (!this.liveFramesDirty) {
      return this.liveFrames;
    }

    this.liveFrames = this.liveFrameBuffer.toArray();
    this.liveFramesDirty = false;

    return this.liveFrames;
  };

  getLiveSummarySnapshot = () => {
    this.liveSummary = this.liveFrameSummary.getSummary(
      this.getLiveFramesSnapshot()
    );
    return this.liveSummary;
  };

  getLiveSecondBucketsSnapshot = () => {
    if (!this.liveSecondBucketsDirty) {
      return this.liveSecondBuckets;
    }

    this.liveSecondBuckets = this.liveSecondBuffer.toArray();
    this.liveSecondBucketsDirty = false;

    return this.liveSecondBuckets;
  };

  getRecentSlowFramesSnapshot = () => {
    if (!this.liveRecentSlowFramesDirty) {
      return this.liveRecentSlowFrames;
    }

    this.liveRecentSlowFrames = this.liveRecentSlowFrameBuffer.toArray();
    this.liveRecentSlowFramesDirty = false;

    return this.liveRecentSlowFrames;
  };

  getTopTaskHotspots = () => {
    return this.taskRecorder?.getTopHotspots() || [];
  };

  installTaskRecorder = () => {
    this.taskRecorder?.install();
  };

  uninstallTaskRecorder = () => {
    this.taskRecorder?.uninstall();
  };

  appendFrame = (
    frame: PerformanceFrameSample,
    onSlowFrameRecorded: () => void
  ) => {
    const evictedFrame = this.liveFrameBuffer.append(frame);
    this.liveFramesDirty = true;
    this.liveFrameSummary.append({ evictedFrame, frame });

    if (this.recordSlowFrame(frame)) {
      onSlowFrameRecorded();
    }

    this.recordFrameSecondBucket(frame);
  };

  observeTimelineEntries = () => {
    if (
      typeof PerformanceObserver === "undefined" ||
      this.timelineObserver ||
      !Array.isArray(PerformanceObserver.supportedEntryTypes)
    ) {
      return;
    }

    const supportedEntryTypes = PerformanceObserver.supportedEntryTypes.filter(
      (entryType) =>
        entryType === "long-animation-frame" || entryType === "longtask"
    );

    if (supportedEntryTypes.length === 0) {
      return;
    }

    this.timelineObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        this.liveRecentTimelineEntryBuffer.append({
          attribution: toTimelineAttribution(entry),
          blockingDurationMs:
            "blockingDuration" in entry
              ? readNumberMetadata(entry.blockingDuration)
              : undefined,
          durationMs: entry.duration,
          endTime: entry.startTime + entry.duration,
          entryType: entry.entryType,
          name: entry.name,
          scripts: toTimelineScripts(entry),
          startTime: entry.startTime,
        });
      }
    });
    this.timelineObserver.observe({
      entryTypes: supportedEntryTypes,
    });
  };

  disconnectTimelineObserver = () => {
    this.timelineObserver?.disconnect();
    this.timelineObserver = null;
  };

  clear = () => {
    this.liveFrameBuffer.clear();
    this.liveRecentSlowFrameBuffer.clear();
    this.liveRecentTimelineEntryBuffer.clear();
    this.liveRecentSlowFrames = [];
    this.liveRecentSlowFramesDirty = false;
    this.liveSecondBuffer.clear();
    this.liveSecondBuckets = [];
    this.liveSecondBucketsDirty = false;
    this.liveFrames = [];
    this.liveFramesDirty = false;
    this.liveFrameSummary.clear();
    this.liveSummary = toSummary([]);
    this.taskRecorder?.clear();
    this.taskRecorder?.uninstall();
  };

  private readonly getFrameTimelineEntries = (
    frame: PerformanceFrameSample
  ) => {
    const frameStartMs = frame.timestamp - frame.durationMs;
    const minimumStartTime = Math.max(
      0,
      frameStartMs - SLOW_FRAME_TIMELINE_LOOKBACK_MS
    );

    return this.liveRecentTimelineEntryBuffer.toArray().filter((entry) => {
      return (
        entry.startTime < frame.timestamp && entry.endTime > minimumStartTime
      );
    });
  };

  private readonly getFrameTaskRuns = (frame: PerformanceFrameSample) => {
    if (!this.taskRecorder) {
      return {
        overlappingTasks: [] as RuntimeTaskRun[],
        recentTaskHotspots: [] as RuntimeTaskHotspot[],
        recentTasks: [] as RuntimeTaskRun[],
      };
    }

    const frameStartMs = frame.timestamp - frame.durationMs;
    const taskRuns = this.taskRecorder.getRecentRunsSince(
      Math.max(0, frame.timestamp - SLOW_FRAME_TASK_LOOKBACK_MS)
    );
    const recentTasks = taskRuns.slice(-MAX_SLOW_FRAME_TASKS);
    const overlappingTasks = taskRuns
      .filter((task) => {
        return task.startedAt < frame.timestamp && task.endedAt > frameStartMs;
      })
      .slice(-MAX_SLOW_FRAME_TASKS);

    return {
      overlappingTasks,
      recentTaskHotspots: this.taskRecorder
        .getTopHotspots(taskRuns)
        .slice(0, 3),
      recentTasks,
    };
  };

  private readonly recordSlowFrame = (frame: PerformanceFrameSample) => {
    if (!(frame.durationMs > SLOW_FRAME_THRESHOLD_MS)) {
      return false;
    }

    const { overlappingTasks, recentTaskHotspots, recentTasks } =
      this.getFrameTaskRuns(frame);

    this.liveRecentSlowFrameBuffer.append(
      createSlowFrameDiagnostic({
        frame,
        isFocused: typeof document === "undefined" ? true : document.hasFocus(),
        overlappingTasks,
        recentTaskHotspots,
        recentTasks,
        timelineEntries: this.getFrameTimelineEntries(frame),
        visibilityState:
          typeof document === "undefined"
            ? "unknown"
            : document.visibilityState,
      })
    );
    this.liveRecentSlowFramesDirty = true;
    return true;
  };

  private readonly recordFrameSecondBucket = (
    frame: PerformanceFrameSample
  ) => {
    const secondId = Math.floor(frame.timestamp / 1000);
    const buckets = this.getLiveSecondBucketsSnapshot();
    const lastSecondBucket = buckets.at(-1);

    if (!(lastSecondBucket && lastSecondBucket.id === secondId)) {
      this.liveSecondBuffer.append({
        avgMs: frame.durationMs,
        frameCount: 1,
        id: secondId,
        maxMs: frame.durationMs,
        mergedBuckets: { ...frame.buckets },
        slowCount: frame.durationMs > SLOW_FRAME_THRESHOLD_MS ? 1 : 0,
        spans: frame.spans ? [...frame.spans] : undefined,
      });
      this.liveSecondBucketsDirty = true;
      return;
    }

    const nextFrameCount = lastSecondBucket.frameCount + 1;
    lastSecondBucket.avgMs =
      (lastSecondBucket.avgMs * lastSecondBucket.frameCount +
        frame.durationMs) /
      nextFrameCount;
    lastSecondBucket.frameCount = nextFrameCount;
    lastSecondBucket.maxMs = Math.max(lastSecondBucket.maxMs, frame.durationMs);
    lastSecondBucket.slowCount +=
      frame.durationMs > SLOW_FRAME_THRESHOLD_MS ? 1 : 0;
    mergeFrameBuckets(lastSecondBucket.mergedBuckets, frame.buckets);

    if (frame.spans?.length) {
      lastSecondBucket.spans = [
        ...(lastSecondBucket.spans || []),
        ...frame.spans,
      ];
    }
  };
}
