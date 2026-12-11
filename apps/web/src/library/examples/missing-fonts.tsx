import { useState } from "react";
import { MissingFontsExportDialog } from "@/components/panels/missing-fonts-export-dialog";
import { Button } from "@/components/ui/button";
export const Example = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Review missing font</Button>
      <MissingFontsExportDialog
        missingFonts={[
          {
            family: "Sample Sans",
            style: "Bold",
            postscriptName: "SampleSans-Bold",
            fullName: "Sample Sans Bold",
          },
        ]}
        onOpenChange={setOpen}
        open={open}
      />
    </>
  );
};
