import {
  Select,
  SelectItem,
  SelectPopup,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Example = () => (
  <Select defaultValue="Normal">
    <SelectTrigger aria-label="Blend mode" className="w-48" size="field">
      <SelectValue />
    </SelectTrigger>
    <SelectPopup>
      <SelectItem value="Normal">Normal</SelectItem>
      <SelectSeparator />
      {["Multiply", "Screen", "Overlay"].map((mode) => (
        <SelectItem key={mode} value={mode}>
          {mode}
        </SelectItem>
      ))}
    </SelectPopup>
  </Select>
);
