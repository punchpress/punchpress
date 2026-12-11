import { useState } from "react";
import { ColorPickerField } from "@/components/ui/color-picker/color-picker-field";

export const Example = () => {
  const [color, setColor] = useState("#20b68c");
  return (
    <div className="grid w-52 gap-3">
      <div className="h-20 rounded-lg" style={{ background: color }} />
      <ColorPickerField onChange={setColor} value={color} />
    </div>
  );
};
