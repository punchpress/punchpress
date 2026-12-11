import { ColorPicker } from "@/components/ui/color-picker/color-picker";

export const Example = () => (
  <div className="w-64 rounded-lg border bg-card p-3">
    <ColorPicker
      defaultValue="#ff7053"
      swatches={[
        "#ff7053",
        "#ffd164",
        "#1db68e",
        "#48c4ef",
        "#7064f5",
        "#30212b",
      ]}
    />
  </div>
);
