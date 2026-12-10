import type { CommentAnchor } from "@punchpress/punch-schema";

// Session-only comment UI (tldraw `state.ts` atoms). Opening or starting a
// document clears everything but the "show resolved" preference.
export interface CommentUiState {
  openThreadId: string | null;
  pending: { anchor: CommentAnchor } | null;
  regionDraft: { h: number; w: number; x: number; y: number } | null;
  showResolved: boolean;
}

export const INITIAL_COMMENT_UI: CommentUiState = {
  openThreadId: null,
  pending: null,
  regionDraft: null,
  showResolved: false,
};
