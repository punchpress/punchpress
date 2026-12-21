import { useState } from "react";
import { MinusIcon, PlusIcon } from "@/components/icons/editing";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  FitIcon,
  MenuIcon,
} from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuShortcut,
  MenuTrigger,
} from "@/components/ui/menu";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useEditorViewportValue } from "@/editor-react/use-editor-viewport-value";
import { useNavigationAnnouncement } from "@/editor-react/use-navigation-announcement";
import { CanvasZoomControl } from "../../canvas/canvas-zoom-control";
import { navigationCommands } from "./navigation-commands";
import { NavigatorPanel } from "./navigator";

const key = "punchpress.navigator.collapsed";

export const ZoomPill = () => {
  const editor = useEditor();
  const announcement = useNavigationAnnouncement();
  const hasContent = useEditorValue((e) => e.viewport.canNavigate("all"));
  const [expanded, setExpanded] = useState(() => {
    try {
      return localStorage.getItem(key) !== "true";
    } catch {
      return true;
    }
  });
  const toggle = () => {
    setExpanded(!expanded);
    try {
      localStorage.setItem(key, String(expanded));
    } catch {
      return;
    }
  };
  const label = expanded ? "Collapse Navigator" : "Expand Navigator";
  return (
    <div className="studio-zoom relative h-full justify-self-end">
      <section
        aria-label="Navigator"
        className="studio-navigator pointer-events-auto absolute right-0 bottom-0"
      >
        {expanded && hasContent && <NavigatorPanel />}
        <div className="navigator-controls flex items-center justify-between">
          <Button
            aria-label="Zoom out"
            title="Zoom out (−)"
            size="icon-toolbar"
            variant="ghost"
            onClick={() => editor.viewport.navigate("out")}
          >
            <MinusIcon />
          </Button>
          <CanvasZoomControl />
          <Button
            aria-label="Zoom in"
            title="Zoom in (=)"
            size="icon-toolbar"
            variant="ghost"
            onClick={() => editor.viewport.navigate("in")}
          >
            <PlusIcon />
          </Button>
          <div className="bg-border mx-1 h-4 w-px" />
          <Button
            aria-label="Fit all"
            title="Fit all (⇧1)"
            disabled={!hasContent}
            size="icon-toolbar"
            variant="ghost"
            onClick={() => editor.viewport.navigate("all")}
          >
            <FitIcon />
          </Button>
          <ViewMenu expanded={expanded} toggle={toggle} />
          <Button
            disabled={!hasContent}
            aria-label={label}
            title={label}
            aria-expanded={expanded}
            onClick={toggle}
            size="icon-toolbar"
            variant="ghost"
          >
            {expanded ? <ChevronDownIcon /> : <ChevronUpIcon />}
          </Button>
        </div>
        <span role="status" className="sr-only">
          {announcement}
        </span>
      </section>
    </div>
  );
};

const ViewMenu = ({
  expanded,
  toggle,
}: {
  expanded: boolean;
  toggle: () => void;
}) => {
  const editor = useEditor();
  useEditorViewportValue((e) =>
    e.viewport.zoom === e.viewport.minZoom
      ? "min"
      : e.viewport.zoom === e.viewport.maxZoom
        ? "max"
        : null
  );
  const available = useEditorValue((e) =>
    navigationCommands.map(({ id }) => e.viewport.canNavigate(id))
  );
  return (
    <Menu modal={false}>
      <Button
        aria-label="Zoom options"
        title="Zoom options"
        render={<MenuTrigger />}
        size="icon-toolbar"
        variant="ghost"
      >
        <MenuIcon />
      </Button>
      <MenuPopup align="end" side="top" sideOffset={8}>
        {navigationCommands.map(({ id, label, shortcut }, index) => (
          <MenuItem
            key={id}
            disabled={!available[index]}
            onClick={() => editor.viewport.navigate(id)}
          >
            {label}
            <MenuShortcut>{shortcut}</MenuShortcut>
          </MenuItem>
        ))}
        <MenuItem onClick={toggle}>
          {expanded ? "Collapse Navigator" : "Expand Navigator"}
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
};
