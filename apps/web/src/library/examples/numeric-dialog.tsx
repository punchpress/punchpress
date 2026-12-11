import { useState } from "react";
import { NumericDialog } from "@/components/numeric-dialog";
import { Button } from "@/components/ui/button";

export const Example = () => {
  const [open, setOpen] = useState(false);
  const [radius, setRadius] = useState(12);
  return (
    <>
      <Button className={open ? "opacity-0" : ""} onClick={() => setOpen(true)}>
        Radius · {radius} px
      </Button>
      <NumericDialog
        onClose={() => setOpen(false)}
        onSubmit={(value) => {
          setRadius(value);
          setOpen(false);
        }}
        spec={
          open
            ? {
                min: 0,
                max: 100,
                title: "Corner radius",
                label: "Radius",
                defaultValue: radius,
                unit: "px",
              }
            : null
        }
      />
    </>
  );
};
