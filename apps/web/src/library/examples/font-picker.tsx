import { createLocalFontOption } from "@punchpress/punch-schema";
import { useState } from "react";
import { FontPicker } from "@/components/fonts-picker/font-picker";

const fonts = ["Arial", "Avenir", "Georgia", "Helvetica", "Menlo"].map(
  (family) =>
    createLocalFontOption({
      family,
      fullName: family,
      postscriptName: family,
      style: "Regular",
    })
);
export const Example = () => {
  const [value, setValue] = useState(fonts[0]);
  return (
    <div className="w-56">
      <FontPicker
        fonts={fonts}
        onValueChange={setValue}
        state="ready"
        value={value}
      />
    </div>
  );
};
