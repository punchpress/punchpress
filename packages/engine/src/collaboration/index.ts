export { getCollaboratorColor } from "./collaborator-color";
export {
  type CollaboratorState,
  getCollaboratorState,
  isCursorInViewport,
} from "./collaborators";
export {
  getAnchorPinPoint as getCommentAnchorPoint,
  getRegionAnchor,
  getShapeAnchorAt,
} from "./comments/anchor-geometry";
export {
  answerComment,
  type CommentAgentResult,
  type CommentRefusal,
  type CommentTarget,
  readComments,
  writeComment,
} from "./comments/comment-agent";
export { findFrameAt } from "./comments/comment-frames";
export type { CommentPin } from "./comments/comment-pins";
export {
  type CommentAuthor,
  type CommentThreadStatus,
  getCommentAuthorName,
  isAgentAuthorId,
} from "./comments/comment-store";
export type { EditorCollaborationApi } from "./editor-collaboration-api";
export { createPresenceState, type PresenceUser } from "./presence-state";
