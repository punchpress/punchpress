import {
  EllipseIcon as Circle,
  RectangleIcon as Square,
  StarIcon as Star,
} from "@/components/canvas/tool-glyphs";

import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";

export const Example = () => {
  const options = ["Circle", "Square", "Star"];
  return (
    <IconSegmentedControl
      aria-label="Shape"
      className="w-52 grid-cols-3"
      defaultValue={["Star"]}
    >
      {[Circle, Square, Star].map((Icon, i) => (
        <IconSegmentedControlItem
          aria-label={options[i]}
          key={options[i]}
          value={options[i]}
        >
          <Icon />
        </IconSegmentedControlItem>
      ))}
    </IconSegmentedControl>
  );
};
