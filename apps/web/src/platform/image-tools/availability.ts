import type { DesktopImageTool } from "@punchpress/desktop-ipc";

const LIVE: Record<DesktopImageTool, boolean> = {
  vectorize: true,
  "remove-background": false,
  analyze: false,
  inspect: false,
};

const BUNDLES_VECTORIZER = import.meta.env.VITE_VECTORIZER_ENABLED === "true";

export const isToolAvailable = (tool: DesktopImageTool) =>
  Boolean(window.electron?.imageTools) && (import.meta.env.DEV || LIVE[tool]);

export const canVectorizeHere = () =>
  BUNDLES_VECTORIZER || isToolAvailable("vectorize");
