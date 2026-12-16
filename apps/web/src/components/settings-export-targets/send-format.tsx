import type { DesktopExportTarget } from "@punchpress/desktop-ipc";
import { ImageIcon, NewFileIcon } from "@/components/icons/documents";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectPopup,
  SelectItem,
} from "@/components/ui/select";
type Output = DesktopExportTarget["output"];
export const SendFormat = ({
  output,
  setOutput,
  legacy,
}: {
  output: Output;
  setOutput: (output: Output) => void;
  legacy: boolean;
}) => {
  const presets = [
    {
      value: "proof",
      label: "Customer proof",
      description: "JPG · 1,000 px longest side · 90% quality · One per frame",
    },
    {
      value: "print",
      label: "Print artwork",
      description: "PNG · Original size · Transparent · One per frame",
    },
    {
      value: "vector",
      label: "Vector artwork",
      description: "SVG · Original size · One per frame",
    },
    ...(legacy
      ? [
          {
            value: "bundle" as const,
            label: "Existing bundle",
            description: "Keeps this command’s existing SVG and PNG settings.",
          },
        ]
      : []),
  ] as const;
  const preset = presets.find((item) => item.value === (output ?? "bundle"));
  return (
    <>
      <span>Send as</span>
      <IconSegmentedControl
        className="settings-segments grid-cols-2"
        aria-label="Send as"
        value={[output === "design" ? "design" : "export"]}
        onValueChange={([value]) => {
          if (value === "design") setOutput("design");
          if (value === "export" && output === "design") setOutput("proof");
        }}
      >
        <IconSegmentedControlItem value="design">
          <NewFileIcon />
          Design file
        </IconSegmentedControlItem>
        <IconSegmentedControlItem value="export">
          <ImageIcon />
          Export preset
        </IconSegmentedControlItem>
      </IconSegmentedControl>
      {output !== "design" && (
        <>
          <span>Preset</span>
          <Select
            items={presets}
            value={preset?.value ?? null}
            onValueChange={(value) => {
              if (value) setOutput(value === "bundle" ? undefined : value);
            }}
          >
            <SelectTrigger size="field" aria-label="Preset">
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {presets.map(({ value, label }) => (
                <SelectItem value={value} key={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </>
      )}
      <p className="text-muted-foreground text-(length:--chrome-text-sm) sm:col-start-2">
        {output === "design"
          ? "One .design file includes the entire editable canvas. Only selected frames get full-size artwork."
          : preset?.description}
      </p>
    </>
  );
};
