import type { DesktopExportTarget } from "@punchpress/desktop-ipc";
import { ImageIcon, NewFileIcon } from "@/components/icons/documents";
import { Button } from "@/components/ui/button";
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
      <div className="bg-muted grid grid-cols-2 gap-1 rounded-md p-1">
        <Button
          type="button"
          aria-pressed={output === "design"}
          onClick={() => setOutput("design")}
          variant={output === "design" ? "outline" : "ghost"}
        >
          <NewFileIcon />
          Design file
        </Button>
        <Button
          type="button"
          aria-pressed={output !== "design"}
          onClick={() => {
            if (output === "design") setOutput("proof");
          }}
          variant={output === "design" ? "ghost" : "outline"}
        >
          <ImageIcon />
          Export preset
        </Button>
      </div>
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
            <SelectTrigger aria-label="Preset">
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
      <div className="bg-muted col-span-2 flex items-center gap-3 rounded-lg p-3">
        {output === "design" ? (
          <NewFileIcon className="size-5 shrink-0" />
        ) : (
          <ImageIcon className="size-5 shrink-0" />
        )}
        <div>
          <div className="font-medium">
            {output === "design" ? "One shared .design file" : preset?.label}
          </div>
          <p className="text-muted-foreground text-(length:--chrome-text-sm)">
            {output === "design"
              ? "Sends the entire editable canvas, including unselected frames. Only selected frames get full-size artwork."
              : preset?.description}
          </p>
        </div>
      </div>
    </>
  );
};
