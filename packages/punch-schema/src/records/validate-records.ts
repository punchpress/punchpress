import type { SerializedStore } from "@punchpress/store";
import { z } from "zod";
import type { PunchRecord } from "../create-punch-schema";
import { getOrderedNodes } from "../node-order";
import { addNodeTreeIssues } from "../schema";

// Cross-record invariants a per-record validator cannot see (tldraw runs
// these as `createIntegrityChecker`): tree shape, asset and thread references.
export const findRecordIssues = (store: SerializedStore<PunchRecord>) => {
  const records = Object.values(store);
  const nodes = getOrderedNodes(
    records.filter((record) => record.typeName === "node")
  );
  const issues: string[] = [];
  const result = z
    .array(z.any())
    .superRefine((value, context) => {
      addNodeTreeIssues(
        value,
        (assetId) => store[assetId]?.typeName === "asset",
        context
      );
    })
    .safeParse(nodes);

  if (!result.success) {
    for (const issue of result.error.issues) {
      const node = nodes[Number(issue.path[1])];
      issues.push(`${node?.id ?? "document"}: ${issue.message}`);
    }
  }

  for (const record of records) {
    if (record.id !== record.id.trim() || !record.id) {
      issues.push(`Invalid record id: ${record.id}`);
    }

    if (
      record.typeName === "comment" &&
      store[record.threadId]?.typeName !== "comment-thread"
    ) {
      issues.push(`${record.id}: Unknown comment thread ${record.threadId}`);
    }
  }

  return issues;
};
