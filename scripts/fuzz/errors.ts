import type { FailureTrace, FuzzAction } from "./types";
export type FuzzFailurePhase = "action" | "invariant";

export class FuzzError extends Error {
  readonly classification: "harness-error" | "product-error";
  readonly phase: FuzzFailurePhase;

  constructor(
    classification: "harness-error" | "product-error",
    phase: FuzzFailurePhase,
    message: string
  ) {
    super(message);
    this.name = "FuzzError";
    this.classification = classification;
    this.phase = phase;
  }
}

const failureSignature = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, "<id>")
    .replace(/\s+/g, " ")
    .trim();
};

const errorMessage = (error: unknown) => {
  return error instanceof Error ? error.message : String(error);
};

const errorStack = (error: unknown) => {
  return error instanceof Error ? error.stack : undefined;
};

export const makeFailure = (
  error: unknown,
  fallbackPhase: "action" | "invariant",
  step: number,
  action: FuzzAction,
  beforeDocumentHash: string,
  beforeSessionHash: string,
  afterDocumentHash?: string,
  afterSessionHash?: string
): FailureTrace => {
  const fuzzError = error instanceof FuzzError ? error : null;
  return {
    action,
    afterDocumentHash,
    afterSessionHash,
    beforeDocumentHash,
    beforeSessionHash,
    classification: fuzzError?.classification ?? "product-error",
    message: errorMessage(error),
    phase: fuzzError?.phase ?? fallbackPhase,
    signature: failureSignature(error),
    stack: errorStack(error),
    step,
  };
};
