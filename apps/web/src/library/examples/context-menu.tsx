import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuPopup,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubPopup,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useShowToast } from "@/components/ui/toast";

export const Example = () => {
  const show = useShowToast();
  return (
    <ContextMenu>
      <ContextMenuTrigger className="grid h-24 w-64 place-items-center rounded-lg border border-dashed bg-card">
        Right-click here
      </ContextMenuTrigger>
      <ContextMenuPopup>
        <ContextMenuItem
          onClick={() => show({ message: "Duplicate selected" })}
        >
          Duplicate<ContextMenuShortcut>⌘D</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuSub>
          <ContextMenuSubTrigger>Arrange</ContextMenuSubTrigger>
          <ContextMenuSubPopup>
            {["Bring forward", "Send backward"].map((name) => (
              <ContextMenuItem
                key={name}
                onClick={() => show({ message: name })}
              >
                {name}
              </ContextMenuItem>
            ))}
          </ContextMenuSubPopup>
        </ContextMenuSub>
      </ContextMenuPopup>
    </ContextMenu>
  );
};
