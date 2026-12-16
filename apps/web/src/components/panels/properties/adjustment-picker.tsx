import {
  ContrastIcon,
  LevelsIcon,
  PaletteIcon,
} from "@/components/icons/color";
import { ChevronDownIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";

const adjustments = [
  ["Brightness / Contrast", ContrastIcon],
  ["Hue / Saturation", PaletteIcon],
  ["Levels", LevelsIcon],
] as const;

export const PixelActions = () => {
  const { edit } = useEditor().pixelSelection;
  const enabled = useEditorSurfaceValue((e) => e.pixelSelection.edit.canAdjust);
  return (
    <Menu>
      <Button
        disabled={!enabled}
        render={<MenuTrigger disabled={!enabled} />}
        size="field"
        variant="secondary"
      >
        Adjustments
        <ChevronDownIcon />
      </Button>
      <MenuPopup align="end" sideOffset={6}>
        {adjustments.map(([mode, Icon]) => (
          <MenuItem
            key={mode}
            onClick={() => edit.begin(mode)}
            className="gap-2 py-2"
          >
            <Icon strokeWidth={1.7} />
            {mode}
          </MenuItem>
        ))}
      </MenuPopup>
    </Menu>
  );
};
