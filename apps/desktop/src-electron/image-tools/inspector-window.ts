import { randomUUID } from "node:crypto";
import { BrowserWindow, session, type WebContents } from "electron";

const PAGE_URL = "https://inspector.invalid/";

export const INSPECTOR_POLICY = [
  "sandbox allow-scripts allow-downloads allow-modals",
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  "form-action 'none'",
  "base-uri 'none'",
].join("; ");

export const openInspectorWindow = async (
  page: Response["body"],
  owner: WebContents
) => {
  const isolated = session.fromPartition(`inspector-${randomUUID()}`, {
    cache: false,
  });
  isolated.setPermissionRequestHandler((_contents, permission, decide) =>
    decide(permission === "clipboard-sanitized-write")
  );
  isolated.setPermissionCheckHandler(
    (_contents, permission) => permission === "clipboard-sanitized-write"
  );
  isolated.on("will-download", (event, item) => {
    if (!item.getURL().startsWith("blob:")) event.preventDefault();
  });
  isolated.webRequest.onBeforeRequest(({ url }, decide) =>
    decide({ cancel: url !== PAGE_URL && !/^(?:data|blob):/.test(url) })
  );
  let unread = page;
  isolated.protocol.handle("https", () => {
    const body = unread;
    unread = null;
    return new Response(body, {
      headers: {
        "Content-Security-Policy": INSPECTOR_POLICY,
        "Content-Type": "text/html; charset=utf-8",
      },
      status: body ? 200 : 404,
    });
  });
  const window = new BrowserWindow({
    height: 800,
    show: false,
    title: "Inspector",
    webPreferences: {
      contextIsolation: true,
      devTools: false,
      nodeIntegration: false,
      sandbox: true,
      session: isolated,
      webviewTag: false,
    },
    width: 1200,
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  window.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || input.key.toLowerCase() !== "w") return;
    if (!(input.meta || input.control)) return;
    event.preventDefault();
    window.close();
  });
  const close = () => window.close();
  owner.once("destroyed", close);
  window.once("closed", () => owner.off("destroyed", close));
  try {
    await window.loadURL(PAGE_URL);
    window.show();
  } catch (error) {
    window.destroy();
    throw error;
  }
};
