import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const IDENTITY = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };
const ATOP = 'operator="atop"';

const image = (id: string, extra = {}) => ({
  height: 10,
  id,
  name: id,
  opacity: 1,
  parentId: "root",
  src: `data:image/png;base64,${id}`,
  transform: IDENTITY,
  type: "image",
  visible: true,
  width: 10,
  ...extra,
});

const exportBody = async (nodes: unknown[]) => {
  const editor = new Editor();
  editor.getState().loadNodes(nodes as never);
  return (await editor.exportDocument()).split("<metadata>")[0];
};

describe("clip group export", () => {
  test("a clipped layer composites atop the base below it", async () => {
    const body = await exportBody([
      image("base"),
      image("texture", { clipped: true }),
    ]);

    expect(body.split(ATOP)).toHaveLength(2);
    expect(body).toContain("base64,texture");
  });

  test("a clipped layer with nothing below paints unclipped", async () => {
    const body = await exportBody([image("texture", { clipped: true })]);

    expect(body).not.toContain(ATOP);
    expect(body).toContain("base64,texture");
  });

  test("a hidden base hides the layers clipped to it", async () => {
    const body = await exportBody([
      image("base", { visible: false }),
      image("texture", { clipped: true }),
      image("above"),
    ]);

    expect(body).not.toContain("base64,texture");
    expect(body).toContain("base64,above");
  });

  test("an empty base clips its layers to nothing", async () => {
    const body = await exportBody([
      {
        id: "empty",
        name: "Empty",
        opacity: 1,
        parentId: "root",
        type: "empty",
        visible: true,
      },
      image("texture", { clipped: true }),
    ]);

    expect(body).not.toContain("base64,texture");
  });
});
