import { useState } from "react";
import {
  UnsavedDocumentDialog,
  type UnsavedDocumentReason,
} from "@/components/panels/unsaved-document-dialog";
import { Button } from "@/components/ui/button";
import { useShowToast } from "@/components/ui/toast";
export const Example = () => {
  const [reason, setReason] = useState<UnsavedDocumentReason | null>(null);
  const show = useShowToast();
  return (
    <>
      {(["close", "new", "replace", "quit"] as const).map((mode) => (
        <Button
          className="capitalize"
          key={mode}
          onClick={() => setReason(mode)}
          variant="outline"
        >
          {mode}
        </Button>
      ))}
      <UnsavedDocumentDialog
        onChoice={(choice) => {
          setReason(null);
          show({ message: `Preview choice · ${choice}` });
        }}
        onOpenChange={(value) => {
          if (!value) {
            setReason(null);
          }
        }}
        open={Boolean(reason)}
        reason={reason ?? "close"}
      />
    </>
  );
};
