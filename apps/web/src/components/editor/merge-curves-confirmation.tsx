import { createContext, useContext, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEditor } from "../../editor-react/use-editor";
import {
  confirmMergeCurves,
  type PendingMergeCurves,
} from "./merge-curves-command";

const MergeCurvesContext = createContext<((nodeIds?: string[]) => void) | null>(
  null
);

export const MergeCurvesProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const editor = useEditor();
  const [pendingMerge, setPendingMerge] = useState<PendingMergeCurves | null>(
    null
  );
  const activePendingMerge =
    pendingMerge?.editor === editor ? pendingMerge : null;

  const mergeCurves = (nodeIds = editor.selection.ids) => {
    if (!editor.document.paths.canMergeCurves(nodeIds)) {
      return;
    }

    if (editor.document.paths.hasMixedCurveStyles(nodeIds)) {
      setPendingMerge({ editor, nodeIds: [...nodeIds] });
      return;
    }

    editor.document.paths.mergeCurves(nodeIds);
  };

  const confirmMerge = () => {
    confirmMergeCurves(editor, activePendingMerge);
    setPendingMerge(null);
  };

  return (
    <MergeCurvesContext.Provider value={mergeCurves}>
      {children}
      <Dialog
        modal
        onOpenChange={(open) => {
          if (!open) {
            setPendingMerge(null);
          }
        }}
        open={activePendingMerge !== null}
      >
        <DialogPopup
          bottomStickOnMobile={false}
          showCloseButton={false}
          variant="prompt"
        >
          <DialogHeader>
            <DialogTitle>Merge curves into one style?</DialogTitle>
            <DialogDescription>
              These curves have different styles. The merged path will use the
              first selected curve&apos;s style. Separate Curves will not
              restore the other styles. Group selection keeps each curve&apos;s
              appearance.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              onClick={() => setPendingMerge(null)}
              size="chrome"
              variant="outline"
            >
              Cancel
            </Button>
            <Button onClick={confirmMerge} size="chrome">
              Merge Curves
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </MergeCurvesContext.Provider>
  );
};

export const useMergeCurves = () => {
  const mergeCurves = useContext(MergeCurvesContext);

  if (!mergeCurves) {
    throw new Error("useMergeCurves requires MergeCurvesProvider");
  }

  return mergeCurves;
};
