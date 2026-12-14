import { appendEffectRecipe, type Editor } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { type ComponentType, type ReactNode, useState } from "react";
import { StudioPanels } from "@/components/layouts/studio/studio-panels";
import { EditorToastRegistration } from "@/components/ui/editor-toasts";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { EditorRoot } from "@/embed/editor-root";

const examples = import.meta.glob<ComponentType>("./examples/*.tsx", {
  eager: true,
  import: "Example",
});

export const Sample = ({ slug }: { slug: string }) => {
  const Component = examples[`./examples/${slug}.tsx`];
  return <Component />;
};

export const Preview = ({
  dark,
  fixture,
  children,
}: {
  dark: boolean;
  fixture: string;
  children: ReactNode;
}) => {
  const [ready, setReady] = useState(false);
  return (
    <EditorRoot
      autoFocus={false}
      className="sample-editor"
      colorScheme={dark ? "dark" : "light"}
      onMount={(editor) => {
        if (!editor.nodes.all.length) {
          seed(editor, fixture);
        }
        setReady(true);
        return undefined;
      }}
    >
      <TooltipProvider delay={250}>
        <ToastProvider>
          <EditorToastRegistration />
          <StudioPanels>{ready ? children : null}</StudioPanels>
        </ToastProvider>
      </TooltipProvider>
    </EditorRoot>
  );
};

const seed = (editor: Editor, fixture: string) => {
  editor.nodes.addArtboard({ x: 0, y: 0 });
  const board = editor.selection.id;
  editor.nodes.addShape({ x: 100, y: 100 }, "star");
  paintShape(editor, "#ff7053");
  editor.nodes.addShape({ x: 450, y: 320 }, "polygon");
  paintShape(editor, "#17a27f");
  const shape = editor.selection.id;
  if (fixture === "text" || fixture === "document" || fixture === "character") {
    editor.nodes.addText({ x: 160, y: 240 });
    editor.tools.textEditing.setText("Peachy");
    if (fixture === "character") {
      editor.tools.textEditing.setSelection({ start: 1, end: 3 });
      return;
    }
    editor.tools.textEditing.finalize();
  }
  if (fixture === "document") {
    editor.selection.set([]);
  } else if (fixture === "artboard" && board) {
    editor.selection.select(board);
  } else if (fixture !== "text" && shape) {
    editor.selection.select(shape);
  }
  if (fixture === "image") {
    seedImage(editor);
    return;
  }
  configureSelection(editor, fixture, shape);
};

const seedImage = (editor: Editor) => {
  const canvas = document.createElement("canvas");
  canvas.width = 120;
  canvas.height = 80;
  canvas.getContext("2d")?.fillRect(0, 0, 120, 80);
  editor.document.load(
    createPunchFileFromNodes([
      {
        id: "sample-image",
        parentId: "root",
        name: "Raster",
        assetId: "preview-raster",
        src: canvas.toDataURL(),
        mimeType: "image/png",
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
        type: "image",
        visible: true,
        opacity: 1,
        baseX: 0,
        baseY: 0,
        baseWidth: 120,
        baseHeight: 80,
        width: 120,
        height: 80,
        pixelWidth: 120,
        pixelHeight: 80,
      },
    ])
  );
  editor.selection.select("sample-image");
};
const configureSelection = (
  editor: Editor,
  fixture: string,
  shape: string | null
) => {
  if (fixture === "colors") {
    editor.selection.set(
      editor.nodes.all
        .filter((n: { id: string; type: string }) => n.type === "shape")
        .map((n: { id: string }) => n.id)
    );
  }
  if (fixture === "mask" && shape) {
    editor.appearance.masks.addVector("reveal", shape);
  }
  if (fixture === "path" || fixture === "point") {
    editor.document.paths.convertShape();
    if (fixture === "point") {
      editor.tools.pathEditing.start(editor.selection.id);
      editor.tools.pathEditing.setPoint({ contourIndex: 0, segmentIndex: 1 });
    }
  }
  if (fixture === "depth") {
    editor.appearance.effects.set(appendEffectRecipe([], "bands", 120));
  }
  if (fixture === "text") {
    editor.appearance.effects.add();
  }
  if (
    fixture === "eraser" ||
    fixture === "brush" ||
    fixture === "marquee" ||
    fixture === "lasso" ||
    fixture === "magicWand" ||
    fixture === "quickSelection"
  ) {
    editor.tools.setActive(fixture);
  }
};

const paintShape = (editor: Editor, color: string) => {
  const [fill] = editor.selection.colors.list(editor.selection.ids);
  if (fill) {
    editor.selection.colors.set(fill.fieldId, color);
  }
};
