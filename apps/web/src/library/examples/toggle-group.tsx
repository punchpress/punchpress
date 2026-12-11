import {
  AlignCenterIcon as AlignCenter,
  AlignLeftIcon as AlignLeft,
  AlignRightIcon as AlignRight,
  BoldIcon as Bold,
  ItalicIcon as Italic,
} from "@/components/icons/type";

import { Toggle, ToggleGroup } from "@/components/ui/toggle-group";

export const Example = () => {
  const options = ["left", "center", "right"];
  return (
    <>
      <ToggleGroup aria-label="Alignment" defaultValue={["left"]}>
        {[AlignLeft, AlignCenter, AlignRight].map((Icon, i) => (
          <Toggle
            aria-label={options[i]}
            key={options[i]}
            size="icon-toolbar"
            value={options[i]}
          >
            <Icon />
          </Toggle>
        ))}
      </ToggleGroup>
      <ToggleGroup aria-label="Styles" defaultValue={["bold"]} multiple>
        <Toggle aria-label="Bold" size="icon-toolbar" value="bold">
          <Bold />
        </Toggle>
        <Toggle aria-label="Italic" size="icon-toolbar" value="italic">
          <Italic />
        </Toggle>
      </ToggleGroup>
    </>
  );
};
