import {
  type Editor,
  EditorProvider,
  type PunchColorScheme,
  PunchPressEditor,
} from "@punchpress/react";
import "@punchpress/react/punchpress.css";
import { useState } from "react";
import { HostPanel } from "./host-panel";
import { HostToolbar } from "./host-toolbar";
import { SelectionOutline } from "./selection-outline";

const EDITOR_COMPONENTS = { InFrontOfTheCanvas: SelectionOutline };

type EditorId = "a" | "b";

interface EmbedRecord {
  a?: Editor;
  b?: Editor;
  cleanups: EditorId[];
}

declare global {
  interface Window {
    __EMBED__: EmbedRecord;
  }
}

window.__EMBED__ = { cleanups: [] };

const schemeOverride = new URLSearchParams(window.location.search).get(
  "scheme"
) as PunchColorScheme | null;

export const Editors = () => {
  const [showB, setShowB] = useState(true);

  return (
    <>
      <section className="host-editors">
        <HostEditor colorScheme={schemeOverride ?? "light"} id="a" />
        {showB ? (
          <HostEditor colorScheme={schemeOverride ?? "dark"} id="b" />
        ) : null}
      </section>
      <button disabled={!showB} onClick={() => setShowB(false)} type="button">
        Unmount B
      </button>
    </>
  );
};

// The host's own chrome around a bare canvas: the toolbar and panel sit
// outside the editor container and reach it through EditorProvider.
const HostEditor = ({
  colorScheme,
  id,
}: {
  colorScheme: PunchColorScheme;
  id: EditorId;
}) => {
  const [editor, setEditor] = useState<Editor | null>(null);

  const handleMount = (mounted: Editor) => {
    window.__EMBED__[id] = mounted;
    setEditor(mounted);

    return () => {
      window.__EMBED__[id] = undefined;
      window.__EMBED__.cleanups.push(id);
    };
  };

  return (
    <div className="host-editor" data-host-editor={id}>
      {editor ? (
        <EditorProvider editor={editor}>
          <HostToolbar />
        </EditorProvider>
      ) : null}
      <div className="host-editor-body">
        <div className="host-editor-canvas">
          <PunchPressEditor
            colorScheme={colorScheme}
            components={EDITOR_COMPONENTS}
            onMount={handleMount}
          />
        </div>
        {editor ? (
          <EditorProvider editor={editor}>
            <HostPanel />
          </EditorProvider>
        ) : null}
      </div>
    </div>
  );
};
