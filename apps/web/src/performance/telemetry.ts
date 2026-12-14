import {
  incrementPerfCounter as engineIncrementPerfCounter,
  measurePerf as engineMeasurePerf,
  PERF_COUNTERS as ENGINE_PERF_COUNTERS,
  PERF_SPANS as ENGINE_PERF_SPANS,
  type PerfSpanLabel,
  type PerfSpanSample,
  recordPerfSpan as engineRecordPerfSpan,
} from "@punchpress/engine";

export const PERF_COUNTERS = ENGINE_PERF_COUNTERS;
export const PERF_SPANS = ENGINE_PERF_SPANS;

export const incrementPerfCounter = (name: string, amount = 1) => {
  engineIncrementPerfCounter(name, amount);
};

export const measurePerf = <TValue>(
  label: PerfSpanLabel | string,
  callback: () => TValue
): TValue => {
  return engineMeasurePerf(label, callback);
};

export const recordPerfSpan = (sample: PerfSpanSample) => {
  engineRecordPerfSpan(sample);
};
