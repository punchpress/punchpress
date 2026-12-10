import { describe, expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";
import {
  createPunchFileFromNodes,
  createPunchPackage,
  DocumentValidationError,
  loadPunchPackageContents,
  parsePunchFile,
} from "@punchpress/punch-schema";
import { readZipArchive } from "../../../../../packages/punch-schema/src/zip";

const IMAGE_SRC =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR42mP8z8BQDwAFgwJ/lhL1WQAAAABJRU5ErkJggg==";
const MASK_SRC =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mNgYGD4z8DAwMAAAA0AAf8K0qoAAAAASUVORK5CYII=";
const MASK_ISSUE = /mask/;
const IDENTITY = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };

const layerMask = {
  assetId: null,
  bounds: { height: 2, width: 2, x: 3, y: 4 },
  density: 0.5,
  enabled: false,
  feather: 12,
  linked: false,
  outside: 0 as const,
  placement: [1, 0, 0, 1, 40, 50] as [
    number,
    number,
    number,
    number,
    number,
    number,
  ],
  src: MASK_SRC,
};

const vectorMask = {
  contours: [
    {
      closed: true,
      segments: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ].map((point) => ({
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point,
        pointType: "corner" as const,
      })),
    },
  ],
  density: 1,
  enabled: true,
  feather: 0,
  fillRule: "evenodd" as const,
  invert: true,
  linked: true,
  placement: null,
};

const createMaskedNodes = () => [
  {
    assetId: "asset:photo",
    height: 8,
    id: "photo",
    mask: layerMask,
    name: "Photo",
    opacity: 1,
    parentId: "root",
    src: IMAGE_SRC,
    transform: IDENTITY,
    type: "image",
    visible: true,
    width: 8,
  },
  {
    ...createDefaultShapeNode("polygon"),
    clipped: true,
    id: "texture",
    parentId: "root",
    vectorMask,
  },
];

describe("masks in .punch files", () => {
  test("packaged save and load keep mask fields and mask pixels", () => {
    const editor = new Editor();
    editor.getState().loadNodes(createMaskedNodes() as never);

    const packageBytes = createPunchPackage(editor.serializeDocument());
    const entries = readZipArchive(packageBytes);
    const maskEntry = [...entries.keys()].find((path) =>
      path.includes("photo-mask")
    );
    const reloaded = new Editor();
    reloaded.loadDocument(loadPunchPackageContents(packageBytes));

    expect(maskEntry).toBe("assets/raster/photo-mask.png");
    expect(Buffer.from(entries.get(maskEntry as string) as Uint8Array)).toEqual(
      Buffer.from(MASK_SRC.split(",")[1], "base64")
    );
    expect(reloaded.getNode("photo")?.mask).toEqual({
      ...layerMask,
      assetId: "asset:photo-mask",
    });
    expect(reloaded.getNode("texture")?.vectorMask).toEqual(vectorMask);
    expect(reloaded.getNode("texture")?.clipped).toBe(true);
  });

  test("records keep the mask asset id and never the mask pixels", () => {
    const file = JSON.parse(
      createPunchFileFromNodes(createMaskedNodes() as never)
    );
    const photo = file.records.find((record) => record.id === "photo");
    const asset = file.records.find(
      (record) => record.id === "asset:photo-mask"
    );

    expect(photo.mask).toEqual({
      ...layerMask,
      assetId: "asset:photo-mask",
      src: undefined,
    });
    expect("src" in photo.mask).toBe(false);
    expect(asset.props).toEqual({
      h: 2,
      mimeType: "image/png",
      name: "Mask",
      src: MASK_SRC,
      w: 2,
    });
  });

  test("an artboard cannot carry a mask", () => {
    const file = JSON.parse(
      createPunchFileFromNodes([
        {
          background: null,
          height: 100,
          id: "board",
          locked: false,
          name: "Board",
          opacity: 1,
          parentId: "root",
          transform: IDENTITY,
          type: "artboard",
          visible: true,
          width: 100,
        },
      ] as never)
    );
    file.records.find((record) => record.id === "board").mask = {
      ...layerMask,
      assetId: null,
      src: undefined,
    };

    expect(() => parsePunchFile(JSON.stringify(file))).toThrow(
      DocumentValidationError
    );
    expect(() => parsePunchFile(JSON.stringify(file))).toThrow(MASK_ISSUE);
  });
});
