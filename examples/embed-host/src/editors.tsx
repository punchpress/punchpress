import {
  type Editor,
  type PunchColorScheme,
  PunchPressEditor,
} from "@punchpress/react";
import "@punchpress/react/punchpress.css";
import { useState } from "react";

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
      <HostToolbar editor={editor} />
      <div className="host-editor-canvas">
        <PunchPressEditor colorScheme={colorScheme} onMount={handleMount} />
      </div>
    </div>
  );
};

// Plain host chrome that drives the editor directly.
const HostToolbar = ({ editor }: { editor: Editor | null }) => {
  const selectShape = (kind: string) => {
    editor?.setNextShapeKind(kind);
    editor?.setActiveTool("shape");
  };

  return (
    <div aria-label="Host toolbar" role="toolbar">
      <button onClick={() => editor?.setActiveTool("pointer")} type="button">
        Select
      </button>
      <button onClick={() => selectShape("polygon")} type="button">
        Rectangle
      </button>
      <button onClick={() => selectShape("ellipse")} type="button">
        Ellipse
      </button>
      <button onClick={() => editor?.undo()} type="button">
        Undo
      </button>
      <button onClick={() => editor?.redo()} type="button">
        Redo
      </button>
    </div>
  );
};
