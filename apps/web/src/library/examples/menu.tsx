import { ChevronDownIcon as ChevronDown } from "@/components/icons/navigation";

import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
} from "@/components/ui/menu";
import { useShowToast } from "@/components/ui/toast";

export const Example = () => {
  const show = useShowToast();
  return (
    <Menu>
      <Button render={<MenuTrigger />} variant="outline">
        Layer actions <ChevronDown />
      </Button>
      <MenuPopup>
        <MenuGroup>
          <MenuGroupLabel>Layer</MenuGroupLabel>
          <MenuItem onClick={() => show({ message: "Duplicate selected" })}>
            Duplicate<MenuShortcut>⌘D</MenuShortcut>
          </MenuItem>
          <MenuItem disabled>Ungroup</MenuItem>
        </MenuGroup>
        <MenuSeparator />
        <MenuItem onClick={() => show({ message: "Rename selected" })}>
          Rename
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
};
