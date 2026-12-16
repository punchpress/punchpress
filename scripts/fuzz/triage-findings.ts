import type { Finding, ReplayCaseResult } from "./types";

export const buildFindings = (results: ReplayCaseResult[]): Finding[] => {
  const groups = new Map<string, ReplayCaseResult[]>();
  for (const result of results) {
    if (
      result.status !== "reproduced" ||
      result.expectedFailure?.classification !== "product-error"
    ) {
      continue;
    }
    const key = `${result.expectedFailure.phase}:${result.expectedFailure.signature}`;
    const group = groups.get(key) ?? [];
    group.push(result);
    groups.set(key, group);
  }

  return [...groups.entries()].map(([key, group], index) => {
    const first = group[0];
    const failure = first.expectedFailure;
    if (!failure) {
      throw new Error(`Missing expected failure for ${key}`);
    }
    return {
      caseSeeds: group.map((result) => result.caseSeed),
      duplicates: Math.max(0, group.length - 1),
      id: `F${String(index + 1).padStart(3, "0")}`,
      minimalActions: first.minimalActions ?? [],
      replayStatus: "reproduced" as const,
      signature: failure.signature,
    };
  });
};
