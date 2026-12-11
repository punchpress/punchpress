import {
  RedoIcon as Redo2,
  UndoIcon as Undo2,
} from "@/components/icons/editing";

import { Button } from "@/components/ui/button";
import { useShowToast } from "@/components/ui/toast";
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
} from "@/components/ui/toolbar";

export const Example = () => {
  const actions = ["Undo", "Redo"];
  const show = useShowToast();
  return (
    <Toolbar aria-label="History">
      <ToolbarGroup className="flex">
        {[Undo2, Redo2].map((Icon, i) => (
          <ToolbarButton
            aria-label={actions[i]}
            key={actions[i]}
            onClick={() => show({ message: actions[i] })}
            render={<Button size="icon-toolbar" variant="ghost" />}
          >
            <Icon />
          </ToolbarButton>
        ))}
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarButton
        onClick={() => show({ message: "Preview selected" })}
        render={<Button size="toolbar" variant="ghost" />}
      >
        Preview
      </ToolbarButton>
    </Toolbar>
  );
};
