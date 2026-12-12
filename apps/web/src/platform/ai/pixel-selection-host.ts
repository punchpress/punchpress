import type { PixelSelectionHost } from "@punchpress/engine";

let appHost: PixelSelectionHost | null = null;

export const setPixelSelectionHost = (host: PixelSelectionHost | null) => {
  appHost = host;
};

export const getPixelSelectionHost = () => appHost;
