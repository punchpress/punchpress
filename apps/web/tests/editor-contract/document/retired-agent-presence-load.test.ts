import { expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";
import { punchSchema } from "@punchpress/punch-schema";

test("files saved with the retired agent-presence sequence still open", () => {
  const editor = new Editor();
  editor.insertNodes([{ ...createDefaultShapeNode(), id: "shape" }]);
  const file = JSON.parse(editor.serializeDocument());
  // As saved before instance presence replaced agent presence.
  const sequences = Object.fromEntries(
    Object.entries(punchSchema.serialize().sequences).filter(
      ([id]) => !id.endsWith("-presence")
    )
  );

  file.schema = {
    ...punchSchema.serialize(),
    sequences: { ...sequences, "com.punchpress.agent-presence": 0 },
  };

  const reopened = new Editor();
  reopened.loadDocument(JSON.stringify(file));

  expect(reopened.getNode("shape")?.id).toBe("shape");
});
