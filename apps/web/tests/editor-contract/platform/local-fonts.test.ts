import { afterEach, describe, expect, test } from "bun:test";
import { DEFAULT_LOCAL_FONT } from "@punchpress/punch-schema";
import {
  getInitialLocalFontCatalog,
  readLocalFontBytes,
  requestLocalFontCatalog,
} from "../../../src/platform/local-fonts";

const restoreWindow = () => {
  if ("window" in globalThis) {
    Reflect.deleteProperty(globalThis, "window");
  }
};

afterEach(() => {
  restoreWindow();
});

describe("local font catalog availability", () => {
  test("browser initial state leaves installed fonts unqueried", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { queryLocalFonts: () => Promise.resolve([]) },
    });

    expect(await getInitialLocalFontCatalog()).toEqual({
      error: "",
      fonts: [],
      state: "action-required",
    });
  });

  test("browser denial keeps the catalog unresolved", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        queryLocalFonts: () =>
          Promise.reject(new DOMException("Denied", "NotAllowedError")),
      },
    });

    expect(await requestLocalFontCatalog()).toEqual({
      error: "Local font access was denied.",
      fonts: [],
      state: "permission-denied",
    });
  });

  test("desktop scan reports a ready catalog even when no fonts are found", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        electron: { localFonts: { listFonts: () => Promise.resolve([]) } },
      },
    });

    expect(await getInitialLocalFontCatalog()).toEqual({
      error: "",
      fonts: [],
      state: "ready",
    });
  });

  test("desktop scan failure remains an unknown catalog", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        electron: {
          localFonts: {
            listFonts: () => Promise.reject(new Error("Font scan failed")),
          },
        },
      },
    });

    expect(await requestLocalFontCatalog()).toEqual({
      error: "Font scan failed",
      fonts: [],
      state: "error",
    });
  });

  test("desktop initial catalog caches across tabs and refreshes on explicit request", async () => {
    let listCalls = 0;
    const localFonts = {
      listFonts: () => {
        listCalls += 1;
        return Promise.resolve([
          {
            family: "Inter",
            fullName: "Inter Regular",
            id: "inter-regular",
            postscriptName: "Inter-Regular",
            style: "Regular",
          },
        ]);
      },
    };

    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { electron: { localFonts } },
    });

    const first = await getInitialLocalFontCatalog();
    const second = await getInitialLocalFontCatalog();

    expect(first.state).toBe("ready");
    expect(second.fonts).toEqual(first.fonts);
    expect(listCalls).toBe(1);

    await requestLocalFontCatalog();
    expect(listCalls).toBe(2);
  });
});

describe("readLocalFontBytes", () => {
  test("loads the bundled default without requesting local font access", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        queryLocalFonts: () =>
          Promise.reject(new DOMException("Denied", "NotAllowedError")),
      },
    });
    const server = Bun.serve({
      fetch: () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }),
      hostname: "127.0.0.1",
      port: 0,
    });

    try {
      const bytes = await readLocalFontBytes(DEFAULT_LOCAL_FONT, {
        bundledFontUrl: server.url.href,
      });

      expect(bytes).toEqual(new Uint8Array([1, 2, 3]).buffer);
    } finally {
      void server.stop(true);
    }
  });

  test("returns null when the requested browser font is not available", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        queryLocalFonts: () =>
          Promise.resolve([
            {
              blob: () =>
                Promise.resolve(
                  new Blob([new Uint8Array([1, 2, 3])], { type: "font/ttf" })
                ),
              family: "Other Font",
              fullName: "Other Font",
              postscriptName: "OtherFont-Regular",
              style: "Regular",
            },
          ]),
      },
    });

    const bytes = await readLocalFontBytes({
      family: "Missing Font",
      fullName: "Missing Font",
      postscriptName: "MissingFont-Regular",
      style: "Regular",
    });

    expect(bytes).toBeNull();
  });
});
