import { expect, type Page, test } from "@playwright/test";

const SAMPLE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect x="20" y="20" width="200" height="200" rx="24" fill="#165dfc"/></svg>';

const installRecentFilesDesktopMock = async (page: Page) => {
  await page.addInitScript((svgText: string) => {
    const encoder = new TextEncoder();
    const svgBytes = encoder.encode(svgText).buffer;
    const now = new Date().toISOString();
    const recents = [
      {
        fileName: "poster-alpha.svg",
        filePath: "/mock/designs/poster-alpha.svg",
        lastOpenedAt: now,
      },
      {
        fileName: "poster-beta.svg",
        filePath: "/mock/designs/poster-beta.svg",
        lastOpenedAt: now,
      },
    ];

    const state = {
      listFontCalls: 0,
      openCalls: [] as string[],
      pendingResolvers: new Map<string, () => void>(),
      previewCalls: [] as string[],
    };

    const listeners = new Set<() => void>();

    const bridge = Object.assign(state, {
      resolveOpen: (filePath: string) => {
        const resolver = state.pendingResolvers.get(filePath);
        if (resolver) {
          state.pendingResolvers.delete(filePath);
          resolver();
        }
      },
    });

    (
      window as unknown as {
        __RECENT_OPEN_TEST__: typeof bridge;
      }
    ).__RECENT_OPEN_TEST__ = bridge;

    (window as unknown as { electron: unknown }).electron = {
      agentSetup: {
        configureClient: async () => undefined,
        getStatus: async () => ({ clients: [], url: "" }),
      },
      appMenu: {
        updateState: () => undefined,
      },
      documentCommands: {
        markReady: () => undefined,
        onBeforeClose: () => () => undefined,
        onCommand: () => () => undefined,
        onOpenDocument: () => () => undefined,
        onRecentDocumentsChanged: (listener: () => void) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        respondBeforeClose: () => undefined,
      },
      documentFiles: {
        chooseExportDirectory: async () => null,
        chooseSavePath: async () => null,
        clearRecentDocuments: async () => undefined,
        getRecentDocuments: async () => recents.map((entry) => ({ ...entry })),
        getRecentPreview: async (filePath: string) => {
          state.previewCalls.push(filePath);
          return svgBytes.slice(0);
        },
        openDocument: async () => null,
        openFolder: async () => null,
        openRecentDocument: (filePath: string) => {
          state.openCalls.push(filePath);
          return new Promise((resolve) => {
            state.pendingResolvers.set(filePath, () => {
              const match = recents.find(
                (entry) => entry.filePath === filePath
              );
              resolve({
                contents: svgBytes.slice(0),
                fileHandle: filePath,
                fileName: match?.fileName ?? "poster.svg",
              });
            });
          });
        },
        openSvg: async () => null,
        saveDocument: async () => ({
          canceled: true,
          fileHandle: null,
          fileName: null,
        }),
        saveFolder: async () => ({
          canceled: true,
          folderHandle: null,
          folderName: null,
        }),
        writeExportBatch: async () => undefined,
        writeSavedFile: async () => undefined,
      },
      editorCommands: {
        onCommand: () => () => undefined,
      },
      localFonts: {
        listFonts: async () => {
          state.listFontCalls += 1;
          return [];
        },
        readFont: async () => null,
      },
      versions: {
        chrome: "test",
        electron: "test",
        node: "test",
      },
    };
  }, SAMPLE_SVG);
};

test.describe("home recent files experience", () => {
  test(
    "shows hover affordance, immediate opening state, blocks duplicate opens, and reuses open tabs and cached previews",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await installRecentFilesDesktopMock(page);
      await page.setViewportSize({ height: 760, width: 1280 });
      await page.goto("/");

      const alphaCard = page.locator(".home-print", {
        hasText: "poster-alpha",
      });
      const betaCard = page.locator(".home-print", { hasText: "poster-beta" });

      await expect(alphaCard).toBeVisible();
      await expect(betaCard).toBeVisible();
      await expect(alphaCard.locator("img")).toBeVisible();
      await expect(betaCard.locator("img")).toBeVisible();

      const prewarmedFontCalls = await page.evaluate(
        () =>
          (
            window as unknown as {
              __RECENT_OPEN_TEST__: { listFontCalls: number };
            }
          ).__RECENT_OPEN_TEST__.listFontCalls
      );
      expect(prewarmedFontCalls).toBe(1);

      const dateBeforeHover = await alphaCard
        .locator(".home-date")
        .evaluate((element) => Number(getComputedStyle(element).opacity));
      expect(dateBeforeHover).toBe(0);

      await alphaCard.hover();
      await expect
        .poll(async () =>
          alphaCard
            .locator(".home-date")
            .evaluate((element) => Number(getComputedStyle(element).opacity))
        )
        .toBeGreaterThan(0.9);

      await alphaCard.click();

      await expect(alphaCard).toHaveAttribute("data-opening", "true");
      await expect(alphaCard).toHaveAttribute("aria-busy", "true");
      await expect(alphaCard.locator(".home-opening-badge")).toContainText(
        "Opening…"
      );
      await expect(betaCard).toHaveAttribute("data-dimmed", "true");

      await alphaCard.click({ force: true });
      const openCallsWhileLoading = await page.evaluate(
        () =>
          (
            window as unknown as {
              __RECENT_OPEN_TEST__: { openCalls: string[] };
            }
          ).__RECENT_OPEN_TEST__.openCalls
      );
      expect(openCallsWhileLoading).toEqual(["/mock/designs/poster-alpha.svg"]);

      await page.evaluate(() => {
        (
          window as unknown as {
            __RECENT_OPEN_TEST__: { resolveOpen: (filePath: string) => void };
          }
        ).__RECENT_OPEN_TEST__.resolveOpen("/mock/designs/poster-alpha.svg");
      });

      await expect(
        page.getByRole("button", { name: "Text (T)" })
      ).toBeVisible();
      await expect(page.locator("[data-slot=tab][data-active]")).toContainText(
        "poster-alpha"
      );

      const fontCallsAfterOpen = await page.evaluate(
        () =>
          (
            window as unknown as {
              __RECENT_OPEN_TEST__: { listFontCalls: number };
            }
          ).__RECENT_OPEN_TEST__.listFontCalls
      );
      expect(fontCallsAfterOpen).toBe(1);

      const previewCallsBeforeHomeReturn = await page.evaluate(
        () =>
          (
            window as unknown as {
              __RECENT_OPEN_TEST__: { previewCalls: string[] };
            }
          ).__RECENT_OPEN_TEST__.previewCalls.length
      );

      await page.getByRole("button", { name: "Open main menu" }).click();
      await page.getByRole("menuitem", { exact: true, name: "Home" }).click();
      await expect(alphaCard.locator("img")).toBeVisible();

      const previewCallsAfterHomeReturn = await page.evaluate(
        () =>
          (
            window as unknown as {
              __RECENT_OPEN_TEST__: { previewCalls: string[] };
            }
          ).__RECENT_OPEN_TEST__.previewCalls.length
      );
      expect(previewCallsAfterHomeReturn).toBe(previewCallsBeforeHomeReturn);

      await alphaCard.click();
      await expect(page.locator("[data-slot=tab][data-active]")).toContainText(
        "poster-alpha"
      );

      const openCallsAfterReclick = await page.evaluate(
        () =>
          (
            window as unknown as {
              __RECENT_OPEN_TEST__: { openCalls: string[] };
            }
          ).__RECENT_OPEN_TEST__.openCalls
      );
      expect(openCallsAfterReclick).toEqual(["/mock/designs/poster-alpha.svg"]);
    }
  );
});
