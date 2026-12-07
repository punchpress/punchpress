import { describe, expect, test } from "bun:test";
import {
  extractOpenLinksFromArgv,
  fetchOpenLinkImage,
  parseOpenLink,
} from "./open-links";

const ATLAS_IMAGE =
  "https://cdn.example.com/assets/downsyndrome.33.0.png?sig=abc";

describe("punchpress:// open links", () => {
  test("parses an https image link and names it after the file", () => {
    expect(
      parseOpenLink(`punchpress://open?url=${encodeURIComponent(ATLAS_IMAGE)}`)
    ).toEqual({ fileName: "downsyndrome.33.0.png", imageUrl: ATLAS_IMAGE });
    expect(
      parseOpenLink(
        `punchpress://open?url=${encodeURIComponent(ATLAS_IMAGE)}&name=Proud%20Aunt.png`
      )?.fileName
    ).toBe("Proud Aunt.png");
  });

  test("rejects other actions, non-https sources, and junk", () => {
    expect(parseOpenLink("punchpress://delete?url=https://x.test/a.png")).toBe(
      null
    );
    expect(
      parseOpenLink("punchpress://open?url=http://evil.test/a.png")
    ).toBeNull();
    expect(
      parseOpenLink("punchpress://open?url=file:///etc/passwd")
    ).toBeNull();
    expect(parseOpenLink("punchpress://open")).toBeNull();
    expect(parseOpenLink("not a url")).toBeNull();
    expect(
      parseOpenLink("punchpress://open?url=http://localhost:5173/a.png")
    ).not.toBeNull();
  });

  test("finds links among process arguments", () => {
    expect(
      extractOpenLinksFromArgv(["/app", "--flag", "punchpress://open?url=x"])
    ).toEqual(["punchpress://open?url=x"]);
  });

  test("downloads the image and refuses non-images", async () => {
    const request = {
      fileName: "downsyndrome.33.0.png",
      imageUrl: ATLAS_IMAGE,
    };
    const png = new Uint8Array([137, 80, 78, 71]);
    const opened = await fetchOpenLinkImage(
      request!,
      async () =>
        new Response(png, { headers: { "content-type": "image/png" } })
    );

    expect(opened).toMatchObject({
      fileHandle: null,
      fileName: "downsyndrome.33.0.png",
      kind: "image",
      mimeType: "image/png",
    });
    expect(new Uint8Array(opened.contents)).toEqual(png);

    await expect(
      fetchOpenLinkImage(
        { fileName: "page", imageUrl: "https://x.test/page" },
        async () =>
          new Response("<html>", { headers: { "content-type": "text/html" } })
      )
    ).rejects.toThrow("not a PNG or JPG");
  });
});
