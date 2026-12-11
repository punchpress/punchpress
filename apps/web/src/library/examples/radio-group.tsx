import { Radio, RadioGroup } from "@/components/ui/radio-group";

export const Example = () => (
  <RadioGroup aria-label="Format" defaultValue="SVG">
    {["SVG", "PNG", "JPEG"].map((format) => (
      <label className="flex items-center gap-2" htmlFor={format} key={format}>
        <Radio id={format} value={format} />
        {format}
      </label>
    ))}
  </RadioGroup>
);
