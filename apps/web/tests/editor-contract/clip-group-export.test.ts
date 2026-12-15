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

const shadow = {
  blur: 0,
  color: "#000000",
  enabled: true,
  id: "shadow",
  kind: "drop-shadow",
  opacity: 1,
  x: 4,
  y: 4,
};

// Four clip groups nested in each other, each base a shadowed group holding
// the next level, with one image at the bottom.
const nestedClipGroups = () => {
  const nodes: unknown[] = [];
  let parentId = "root";

  for (let level = 1; level <= 4; level += 1) {
    const groupId = `group-${level}`;

    nodes.push(
      {
        effects: [shadow],
        id: groupId,
        name: groupId,
        opacity: 1,
        parentId,
        transform: IDENTITY,
        type: "group",
        visible: true,
      },
      image(`texture-${level}`, { clipped: true, parentId })
    );
    parentId = groupId;
  }

  nodes.push(image("leaf", { parentId }));
  return nodes;
};

const exportBody = async (nodes: unknown[]) => {
  const editor = new Editor();
  editor.getState().loadNodes(nodes as never);
  return (await editor.document.export()).split("<metadata>")[0];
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

    expect(body).toContain('<g display="none" punch:role="clip-stack">');
    expect(body.indexOf("base64,texture")).toBeGreaterThan(
      body.indexOf('<g display="none" punch:role="clip-stack">')
    );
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

    expect(body).toContain('<g display="none" punch:role="clip-stack">');
    expect(body.indexOf("base64,texture")).toBeGreaterThan(
      body.indexOf('<g display="none" punch:role="clip-stack">')
    );
  });

  test("nested shadowed clip bases paint their content once", async () => {
    const body = await exportBody(nestedClipGroups());

    expect(body.split("base64,leaf")).toHaveLength(2);
    expect(body.split(ATOP)).toHaveLength(5);
    expect(body.length).toBeLessThan(8000);
  });
});

test("a blended clipped image reopens as one editable alpha-locked layer above its base", async () => {
  const editor = new Editor();
  editor
    .getState()
    .loadNodes([
      image("base"),
      image("ink", { alphaLocked: true, blendMode: "multiply", clipped: true }),
    ] as never);
  const reopened = new Editor();
  await reopened.document.loadSvg(await editor.document.saveSvgAsync());
  expect(reopened.nodes.all.map((n) => n.id)).toEqual(["base", "ink"]);
  expect(reopened.nodes.get("ink")).toMatchObject({
    alphaLocked: true,
    blendMode: "multiply",
    clipped: true,
  });
});
