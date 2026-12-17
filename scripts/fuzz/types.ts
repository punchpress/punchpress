export type ActionOp =
  | "add-artboard"
  | "add-empty"
  | "add-shape"
  | "add-text"
  | "add-vector"
  | "artboard-drag"
  | "cancel-drag"
  | "delete"
  | "duplicate"
  | "edit-path"
  | "edit-text"
  | "gesture"
  | "layer-drop"
  | "probe-hit"
  | "group"
  | "history-roundtrip"
  | "hit-test"
  | "move"
  | "node-press"
  | "placement"
  | "pointer-press"
  | "reorder"
  | "reparent"
  | "redo"
  | "resize"
  | "rotate"
  | "save-reopen"
  | "select-many"
  | "select-one"
  | "set-tool"
  | "toggle-selection"
  | "toggle-visibility"
  | "undo"
  | "ungroup"
  | "viewport";

export interface FuzzAction {
  op: ActionOp;
  [key: string]: unknown;
}

export type ErrorClass = "harness-error" | "product-error";

export interface FailureTrace {
  classification: ErrorClass;
  message: string;
  phase: "action" | "invariant";
  signature: string;
  stack?: string;
  step: number;
  action: FuzzAction;
  beforeDocumentHash: string;
  beforeSessionHash: string;
  afterDocumentHash?: string;
  afterSessionHash?: string;
}

export interface StepTrace {
  action: FuzzAction;
  afterDocumentHash: string;
  afterSessionHash: string;
  documentMutated: boolean;
  sessionMutated: boolean;
  step: number;
}

export interface CaseTrace {
  scene?: "varied" | "cross-parent";
  actions: FuzzAction[];
  failure?: FailureTrace;
  final: {
    documentHash: string;
    nodeCount: number;
    sessionHash: string;
  };
  seed: number;
  status: "failed" | "passed";
  steps: StepTrace[];
}

export interface CoverageSummary {
  actionCounts: Record<string, number>;
  actionDocumentMutations: Record<string, number>;
  actionSessionMutations: Record<string, number>;
  casesFailed: number;
  casesPassed: number;
  checks: Record<string, number>;
  skipped: Record<string, number>;
  nodeTypes: Record<string, number>;
  stepsExecuted: number;
}

export interface SweepLedger {
  cases: CaseTrace[];
  coverage: CoverageSummary;
  run: {
    id: string;
    revision: string;
    replayCommand: string;
    seedCount: number;
    seedStart: number;
    startedAt: string;
    stepsPerSeed: number;
  };
  schemaVersion: 1;
}

export interface ReplayCaseResult {
  caseSeed: number;
  expectedFailure: FailureTrace | null;
  minimalActions?: FuzzAction[];
  repetitions: Array<{
    divergence?: string;
    failure: FailureTrace | null;
    status: "diverged" | "failed" | "passed";
  }>;
  status:
    | "harness-error"
    | "intermittent"
    | "not-reproduced"
    | "reproduced"
    | "uncertain";
}

export interface Finding {
  caseSeeds: number[];
  duplicates: number;
  id: string;
  minimalActions: FuzzAction[];
  replayStatus: ReplayCaseResult["status"];
  signature: string;
}
