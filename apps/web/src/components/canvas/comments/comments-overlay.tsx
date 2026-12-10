import { cn } from "@/lib/utils";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { CommentPin } from "./comment-pin";
import { PendingComposer } from "./pending-composer";
import { RegionBox } from "./region-box";
import { ThreadPopover } from "./thread-popover";
import { useCommentPins } from "./use-comment-pins";

// Comment pins, the region being drawn, the composer and the open thread,
// in screen space above the canvas. Wheel events over it pan the canvas.
// A raster crop hides it but keeps it mounted, so a draft survives.
export const CommentsOverlay = () => {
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

const selectCommentUi = (_, state) => state.comments;

const selectIsRasterCropping = (_, state) => Boolean(state.rasterCropSession);

const getRegion = (anchor) => (anchor?.type === "region" ? anchor : null);
