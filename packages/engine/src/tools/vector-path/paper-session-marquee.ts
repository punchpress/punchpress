import type paper from "paper";
import type { VectorPaperSessionState } from "./paper-session-state";
import { getZeroPoint } from "./paper-session-styles";

const SELECTION_MARQUEE_DASH_ARRAY = [6, 4];

export interface PaperSessionMarqueeController {
  hideSelectionMarquee: () => void;
  syncSelectionMarquee: () => void;
}

export const createPaperSessionMarqueeController = (
  scope: paper.PaperScope,
  state: VectorPaperSessionState
): PaperSessionMarqueeController => {
  const ensureSelectionMarquee = () => {
    if (state.selectionMarqueePath) {
      return state.selectionMarqueePath;
    }

    const fillColor = state.styles.hoverHalo.clone();
    fillColor.alpha = 0.12;
    const strokeColor = state.styles.selected.clone();
    strokeColor.alpha = 0.7;

    state.selectionMarqueePath = new scope.Path.Rectangle({
      dashArray: SELECTION_MARQUEE_DASH_ARRAY,
      fillColor,
      insert: true,
      point: getZeroPoint(),
      size: new scope.Size(0, 0),
      strokeColor,
      strokeWidth: 1,
      visible: false,
    });

    return state.selectionMarqueePath;
  };

  const hideSelectionMarquee = () => {
    state.selectionMarquee = null;

    if (!state.selectionMarqueePath) {
      return;
    }

    state.selectionMarqueePath.visible = false;
  };

  const syncSelectionMarquee = () => {
    const marquee = state.selectionMarquee;

    if (!marquee) {
      hideSelectionMarquee();
      return;
    }

    const path = ensureSelectionMarquee();
    const rectangle = new scope.Rectangle(marquee.origin, marquee.current);

    path.removeSegments();
    path.addSegments([
      new scope.Segment(rectangle.topLeft),
      new scope.Segment(rectangle.topRight),
      new scope.Segment(rectangle.bottomRight),
      new scope.Segment(rectangle.bottomLeft),
    ]);
    path.closed = true;
    path.visible = true;
  };

  return {
    hideSelectionMarquee,
    syncSelectionMarquee,
  };
};
