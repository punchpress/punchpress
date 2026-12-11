import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useShowToast } from "@/components/ui/toast";
import { NewFileDialog } from "@/workspace/new-file-dialog";

export const Example = () => {
  const [open, setOpen] = useState(false);
  const show = useShowToast();
  return (
    <>
      <Button onClick={() => setOpen(true)}>New file</Button>
      <NewFileDialog
        onCreate={() => {
          setOpen(false);
          show({ message: "Preset selected" });
        }}
        onOpenChange={setOpen}
        open={open}
      />
    </>
  );
};
