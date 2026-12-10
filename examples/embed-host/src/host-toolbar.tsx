import { useActions, useChromeProps, useTools } from "@punchpress/react";

const TOOLBAR_ACTIONS = new Set(["undo", "redo", "delete", "group", "ungroup"]);

// Plain buttons built from the editor's tool and action tables.
export const HostToolbar = () => {
  const tools = useTools();
  const actions = useActions().filter((action) =>
    TOOLBAR_ACTIONS.has(action.id)
  );

  return (
    <div {...useChromeProps()} aria-label="Host toolbar" role="toolbar">
      {tools.map((tool) => (
        <button
          aria-pressed={tool.isActive}
          key={tool.id}
          onClick={tool.select}
          title={tool.kbd}
          type="button"
        >
          {tool.label}
        </button>
      ))}
      {actions.map((action) => (
        <button
          disabled={!action.enabled}
          key={action.id}
          onClick={action.run}
          title={action.kbd}
          type="button"
        >
          {action.label}
        </button>
      ))}
    </div>
  );
};
