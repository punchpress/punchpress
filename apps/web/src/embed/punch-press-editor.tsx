import { useMemo, useState } from "react";
import { getCanvasCursorStyle } from "../components/canvas/canvas-cursor-assets";
import { MergeCurvesProvider } from "../components/editor/merge-curves-confirmation";
import { ToastProvider } from "../components/ui/toast";
import { TooltipProvider } from "../components/ui/tooltip";
import { EditorContext } from "../editor-react/editor-context";
import { cn } from "../lib/utils";
import { AssetStoreContext } from "./asset-store-context";
import { ComponentsContext } from "./components-context";
import { ContainerContext, PortalHostContext } from "./container-context";
import { DEFAULT_COMPONENTS } from "./default-components";
import { EditorBehaviors } from "./editor-behaviors";
import { ColorSchemeContext } from "./theme-context";
import type { PunchPressEditorProps } from "./types";
import { useEditorInstance } from "./use-editor-instance";
import { useResolvedColorScheme } from "./use-resolved-color-scheme";

export const PunchPressEditor = ({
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
    () => ({ ...DEFAULT_COMPONENTS, ...components }),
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
                    <TooltipProvider delay={0}>
                      <ToastProvider>
                        <MergeCurvesProvider>
                          <EditorBehaviors
                            autoFocus={autoFocus}
                            onMount={onMount}
                          />
                          {children}
                        </MergeCurvesProvider>
                      </ToastProvider>
                    </TooltipProvider>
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
