import {
  Select,
  SelectItem,
  SelectPopup,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CUSTOM, presets, type FileSetup } from "./new-file-presets";
const PresetLabel = ({ item }: { item: (typeof presets)[number] }) => (
  <span className="flex items-center gap-1.5">
    {item.image ? (
      <img
        alt=""
        className="size-5"
        src={item.image}
        style={{ filter: "hue-rotate(" + item.hue + "deg)" }}
      />
    ) : (
      <span aria-hidden="true" className="w-5 text-center text-lg">
        ∞
      </span>
    )}
    {item.name}
  </span>
);

export const PresetField = ({
  setup,
  change,
}: {
  setup: FileSetup;
  change: (value: FileSetup) => void;
}) => {
  const selected = presets.find((item) => item.name === setup.preset);
  return (
    <div className="grid gap-1">
      <span className="text-muted-foreground">Preset</span>
      <Select
        value={setup.preset}
        onValueChange={(value) => {
          const item = presets.find((option) => option.name === value);
          if (item)
            change({
              ...setup,
              preset: item.name,
              width: item.width || setup.width,
              height: item.height || setup.height,
            });
        }}
      >
        <SelectTrigger aria-label="Preset" className="h-(--menu-item-height)">
          <SelectValue>
            {() => selected && <PresetLabel item={selected} />}
          </SelectValue>
        </SelectTrigger>
        <SelectPopup>
          {presets.map((item) => (
            <SelectEntry item={item} key={item.name} />
          ))}
        </SelectPopup>
      </Select>
    </div>
  );
};

const SelectEntry = ({ item }: { item: (typeof presets)[number] }) => (
  <>
    {item.name === CUSTOM && <SelectSeparator />}
    <SelectItem className="sm:text-xs" value={item.name} label={item.name}>
      <span className="flex items-center justify-between gap-3">
        <PresetLabel item={item} />
        {item.width > 0 && (
          <span className="text-muted-foreground text-[11px] tabular-nums">
            {item.width} × {item.height}
          </span>
        )}
      </span>
    </SelectItem>
  </>
);
