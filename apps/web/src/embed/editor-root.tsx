import { useMemo, useState } from "react";
import { getCanvasCursorStyle } from "../components/canvas/canvas-cursor-assets";
import { EditorContext } from "../editor-react/editor-context";
import { cn } from "../lib/utils";
import { AssetStoreContext } from "./asset-store-context";
import { ComponentsContext } from "./components-context";
import { ContainerContext, PortalHostContext } from "./container-context";
import { EditorBehaviors } from "./editor-behaviors";
import { ColorSchemeContext } from "./theme-context";
import type { PunchPressEditorProps } from "./types";
import { useEditorInstance } from "./use-editor-instance";
import { useResolvedColorScheme } from "./use-resolved-color-scheme";

const EMPTY_COMPONENTS = {
  ContextMenu: null,
  InFrontOfTheCanvas: null,
  SelectionToolbar: null,
  Toolbar: null,
};

// The editor's container, contexts, and input wiring, without layout. The
// bare canvas and Studio each render their own tree inside it, so Studio's
// providers can wrap the canvas (tldraw's `TldrawEditor` children).
export const EditorRoot = ({
  assets,
  autoFocus = true,
  children,
  className,
  colorScheme = "light",
  components,
  editor: editorProp,
  fontFaces,
  localFonts,
  onMount,
  snapshot,
}: PunchPressEditorProps) => {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const editor = useEditorInstance({
    editor: editorProp,
    fontFaces,
    localFonts,
    snapshot,
  });
  const resolvedColorScheme = useResolvedColorScheme(colorScheme, container);
  const mergedComponents = useMemo(
    () => ({ ...EMPTY_COMPONENTS, ...components }),
    [components]
  );

  return (
    <div
      className={cn(
        "pp-container",
        `pp-theme__${resolvedColorScheme}`,
        className
      )}
      data-editor-shell-root=""
      ref={setContainer}
      role="application"
      style={{
        ...getCanvasCursorStyle(),
        cursor: "var(--canvas-cursor-default)",
      }}
      tabIndex={-1}
    >
      {container ? (
        <EditorContext.Provider value={editor}>
          <ContainerContext.Provider value={container}>
            <PortalHostContext.Provider value={portalHost}>
              <ColorSchemeContext.Provider value={resolvedColorScheme}>
                <ComponentsContext.Provider value={mergedComponents}>
                  <AssetStoreContext.Provider value={assets ?? null}>
                    <EditorBehaviors autoFocus={autoFocus} onMount={onMount} />
                    {children}
                  </AssetStoreContext.Provider>
                </ComponentsContext.Provider>
              </ColorSchemeContext.Provider>
            </PortalHostContext.Provider>
          </ContainerContext.Provider>
        </EditorContext.Provider>
      ) : null}
      <div
        className="pp-portal-host"
        data-pp-portal-host=""
        ref={setPortalHost}
      />
    </div>
  );
};
