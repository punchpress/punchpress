import { glyph } from "@/components/icons/icon";
import { GridIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
import { useBrowser } from "./use-font-browser";

export const FontLayout = () => {
  const b = useBrowser();
  const name = b.quick ? "Specimen sheet" : "Quick picker";
  return (
    <>
      {!b.quick && (
        <IconSegmentedControl
          aria-label="Specimen columns"
          className="ms-1 w-21 shrink-0 grid-cols-3"
          value={[String(b.columns)]}
          onValueChange={(values) => {
            const next = Number(values[0]);
            if (next === 1 || next === 2 || next === 3) {
              b.save({ ...b.library, columns: next });
              b.focusSearch();
            }
          }}
        >
          {icons.map((Icon, i) => {
            const label = i === 0 ? "1 column" : i + 1 + " columns";
            return (
              <IconSegmentedControlItem
                key={label}
                title={label}
                aria-label={label}
                value={String(i + 1)}
                className="text-muted-foreground data-pressed:bg-primary data-pressed:text-primary-foreground dark:data-pressed:bg-primary"
              >
                <Icon />
              </IconSegmentedControlItem>
            );
          })}
        </IconSegmentedControl>
      )}
      {!b.family && (
        <Button
          size="icon-chrome"
          variant="ghost"
          title={name}
          aria-label={name}
          onClick={() => {
            b.setFiling(null);
            b.setPanel(null);
            b.save({ ...b.library, quickPicker: !b.quick });
            b.focusSearch();
          }}
        >
          {b.quick ? <GridIcon /> : <List />}
        </Button>
      )}
    </>
  );
};

const icons = [1, 2, 3].map((count) =>
  glyph(
    <g fill="currentColor" stroke="none">
      {[0, 1].flatMap((row) =>
        Array.from({ length: count }, (_, i) => (
          <rect
            key={row + "-" + i}
            x={3 + (i * 20) / count}
            y={4 + row * 9}
            width={20 / count - 2}
            height="7"
            rx="1.4"
          />
        ))
      )}
    </g>
  )
);
const List = glyph(<path d="M4 5h.5M9 5h11M4 12h.5M9 12h11M4 19h.5M9 19h11" />);
