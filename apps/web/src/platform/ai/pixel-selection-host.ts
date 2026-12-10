import type { PixelSelectionHost } from "@punchpress/engine";

let appHost: PixelSelectionHost | null = null;

/**
 * Registers the AI services (Generative Fill) an app or embed entry
 * provides. Call before the first editor is created; editors made later
 * pick it up. Without a host the selection task bar hides AI actions.
 */
export const setPixelSelectionHost = (host: PixelSelectionHost | null) => {
  appHost = host;
};

export const getPixelSelectionHost = () => appHost;
