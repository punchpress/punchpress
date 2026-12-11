import { useLayoutEffect, useRef, useState } from "react";

const tokens = [
  "field-height",
  "menu-item-height",
  "toolbar-button",
  "tab-pill-height",
  "panel-heading-height",
  "field-radius",
  "chrome-radius",
  "surface-radius",
  "pane-radius",
  "tab-pill-radius",
  "dialog-radius",
  "chrome-text",
  "chrome-text-sm",
  "field-text",
  "field-label-text",
  "chrome-icon",
  "toolbar-icon",
  "layer-row-height",
];
export const Example = () => {
  const host = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<string[]>([]);
  useLayoutEffect(() => {
    if (host.current) {
      const style = getComputedStyle(host.current);
      setValues(
        tokens.map((token) => style.getPropertyValue(`--${token}`).trim())
      );
    }
  }, []);
  return (
    <div className="grid w-full max-w-xl" ref={host}>
      {tokens.map((token, i) => (
        <div
          className="flex items-center gap-3 border-b py-2 last:border-0"
          key={token}
        >
          <code className="grow">--{token}</code>
          <span className="tabular-nums">{values[i]}</span>
          <div className="flex w-20 justify-center">
            {token.endsWith("radius") ? (
              <div
                className="h-6 w-12 border border-muted-foreground"
                style={{ borderRadius: values[i] }}
              />
            ) : (
              <div
                className="h-1.5 bg-(--canvas-selected)"
                style={{ width: values[i] }}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
