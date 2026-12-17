import { expect, test } from "@playwright/test";
import { centerOn, toScreen } from "./helpers/appearance-sweep";
import { openRoom, startSyncServer } from "./helpers/sync-room";

test(
  "a closed room cancels an active drag and blocks editing until reload",
  { tag: "@sync" },
  async ({ page }) => {
    const server = await startSyncServer();
    try {
      let disconnect!: () => Promise<void>;
      await page.routeWebSocket(/\/connect\//, (client) => {
        const upstream = client.connectToServer();
        disconnect = async () => {
          const reason = { code: 4099, reason: "FORBIDDEN" };
          await client.close(reason);
          await upstream.close(reason);
        };
      });
      await openRoom(page, {
        name: "Ada",
        room: "closed",
        syncUrl: server.url,
      });
      const point = { x: 400, y: 400 };
      const id = await page.evaluate((position) => {
        const editor = window.__PUNCHPRESS_EDITOR__!;
        editor.nodes.addShape(position, "ellipse");
        return editor.selection.id!;
      }, point);
      await centerOn(page, point, 1);
      const p = await toScreen(page, point);
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
      await page.mouse.move(p.x + 80, p.y, { steps: 5 });
      const state = () =>
        page.evaluate((id) => {
          const editor = window.__PUNCHPRESS_EDITOR__!;
          return {
            open: editor.history.hasOpenStep,
            x: editor.nodes.get(id)?.transform.x,
            dragging: editor.selection.preview.isDragging,
          };
        }, id);
      expect(await state()).toMatchObject({ dragging: true, open: true });
      await disconnect();
      const reload = page.getByRole("button", {
        name: "Reload to keep editing",
      });
      await expect(reload).toBeVisible();
      await page.mouse.up();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Delete");
      await page.keyboard.press("Escape");
      await expect(reload).toBeVisible();
      expect(await state()).toEqual({ dragging: false, open: false, x: 400 });
    } finally {
      server.stop();
    }
  }
);
