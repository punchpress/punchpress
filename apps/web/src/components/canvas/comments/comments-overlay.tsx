import type { Editor } from "@punchpress/engine";
import type { CommentAnchor } from "@punchpress/punch-schema";
import { cn } from "@/lib/utils";
import { incrementPerfCounter, PERF_COUNTERS } from "@/performance/telemetry";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { CommentPin } from "./comment-pin";
import { PendingComposer } from "./pending-composer";
import { RegionBox } from "./region-box";
import { ThreadPopover } from "./thread-popover";
import { useCommentPins } from "./use-comment-pins";

export const CommentsOverlay = () => {
  const hasActiveComments = useEditorValue(selectHasActiveComments);

  return hasActiveComments ? <ActiveCommentsOverlay /> : null;
};

const ActiveCommentsOverlay = () => {
  incrementPerfCounter(PERF_COUNTERS.renderCommentsOverlay);
  const pins = useCommentPins();
  const isRasterCropping = useEditorValue(selectIsRasterCropping);
  const { openThreadId, pending, regionDraft } =
    useEditorValue(selectCommentUi);
  const openPin = pins.find((pin) => pin.thread.id === openThreadId);
  const region =
    regionDraft ??
    getRegion(pending?.anchor) ??
    getRegion(openPin?.thread.anchor);

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 z-20 overflow-hidden",
        isRasterCropping && "hidden"
      )}
      data-comment-overlay=""
    >
      {region ? <RegionBox rect={region} /> : null}
      {pins.map((pin) => (
        <CommentPin
          isOpen={pin.thread.id === openThreadId}
          key={pin.thread.id}
          pin={pin}
        />
      ))}
      {pending ? <PendingComposer /> : null}
      {openPin ? <ThreadPopover key={openPin.thread.id} pin={openPin} /> : null}
    </div>
  );
};

type EditorState = ReturnType<Editor["getState"]>;

const selectHasActiveComments = (editor: Editor, state: EditorState) =>
  Boolean(
    state.comments.openThreadId ||
    state.comments.pending ||
    state.comments.regionDraft ||
    editor.collaboration.getCommentThreads().length > 0
  );

const selectCommentUi = (_: Editor, state: EditorState) => state.comments;

const selectIsRasterCropping = (_: Editor, state: EditorState) =>
  Boolean(state.rasterCropSession);

const getRegion = (anchor: CommentAnchor | null | undefined) =>
  anchor?.type === "region" ? anchor : null;
