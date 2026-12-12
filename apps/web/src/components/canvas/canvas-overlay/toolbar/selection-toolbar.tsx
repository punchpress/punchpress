import type { Editor } from "@punchpress/engine";
import { Fragment, memo } from "react";
import { Icon } from "@/components/icons/icon";
import { Button } from "@/components/ui/button";
import { Toolbar, ToolbarSeparator } from "@/components/ui/toolbar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useEditor } from "../../../../editor-react/use-editor";
import {
  resolveSelectionToolbarActions,
  type SelectionToolbarAction,
} from "./actions";
import { useToolbarAnchorLayout } from "./use-toolbar-anchor-layout";
import {
  type SelectionToolbarPresenceState,
  useSelectionToolbarPresence,
} from "./use-toolbar-presence";
import { useSelectionToolbarState } from "./use-toolbar-state";

const getSelectionToolbarStyle = (editor: Editor) => {
  const host = editor.hostRef;
  const bottomToolbar = host
    ?.closest("[data-designer-content]")
    ?.querySelector(".canvas-bottom-toolbar");

  if (!host) {
    return null;
  }

  const hostRect = host.getBoundingClientRect();
  const anchorRect =
    bottomToolbar instanceof HTMLElement
      ? bottomToolbar.getBoundingClientRect()
      : null;

  if (!anchorRect) {
    return null;
  }

  return {
    left: `${anchorRect.left - hostRect.left + anchorRect.width / 2}px`,
    top: `${Math.max(16, anchorRect.top - hostRect.top - 12)}px`,
    transform: "translate(-50%, -100%)",
  };
};

export const getRenderedSelectionToolbarActions = (
  actions: SelectionToolbarAction[],
  presenceState: SelectionToolbarPresenceState<SelectionToolbarAction> | null
) => {
  if (actions.length > 0) {
    return actions;
  }

  return presenceState?.actions || [];
};

export const CanvasSelectionToolbar = memo(function CanvasSelectionToolbar() {
  const editor = useEditor();
  useToolbarAnchorLayout(editor);
  const toolbarState = useSelectionToolbarState();
  const actions = resolveSelectionToolbarActions(editor, toolbarState);
  const presenceKey = `${toolbarState?.selectionKey || "hidden"}:${actions
    .map((action) => {
      return `${action.id}:${action.variant}:${action.isActive ? "active" : "idle"}`;
    })
    .join(",")}`;
  const presenceState = useSelectionToolbarPresence(actions, presenceKey);
  const renderedActions = getRenderedSelectionToolbarActions(
    actions,
    presenceState
  );
  const style = getSelectionToolbarStyle(editor);

  if (!(presenceState && style && renderedActions.length > 0)) {
    return null;
  }

  return (
    <div
      className="canvas-selection-toolbar pointer-events-none absolute z-30"
      data-phase={presenceState.phase}
      onPointerDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      style={style}
    >
      <div
        className="canvas-selection-toolbar-shell"
        data-phase={presenceState.phase}
      >
        <Toolbar
          className={
            presenceState.phase === "closing"
              ? "pointer-events-none"
              : "pointer-events-auto"
          }
        >
          {renderedActions.map((action, index) => {
            return (
              <Fragment key={action.id}>
                {index > 0 ? <ToolbarSeparator /> : null}
                <SelectionToolbarActionButton action={action} />
              </Fragment>
            );
          })}
        </Toolbar>
      </div>
    </div>
  );
});

const SelectionToolbarActionButton = ({
  action,
}: {
  action: SelectionToolbarAction;
}) => {
  const button = (
    <Button
      aria-label={action.title}
      className={
        action.isIconOnly ? undefined : "text-foreground/84 font-normal"
      }
      data-active={action.isActive ? "true" : "false"}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        action.onSelect();
      }}
      size={action.isIconOnly ? "icon-toolbar" : "toolbar"}
      title={action.title}
      variant={action.variant}
    >
      {action.icon ? (
        <Icon color="currentColor" icon={action.icon} strokeWidth={1.6} />
      ) : (
        action.label
      )}
      {!action.isIconOnly && action.shortcutLabel ? (
        <span className="bg-foreground/8 text-foreground/50 rounded-(--field-swatch-radius) px-1 py-0.5 text-(length:--chrome-text-sm) leading-none">
          {action.shortcutLabel}
        </span>
      ) : null}
    </Button>
  );

  if (!action.isIconOnly) {
    return button;
  }

  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent>{action.title}</TooltipContent>
    </Tooltip>
  );
};
