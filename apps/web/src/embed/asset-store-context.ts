import { createContext, useContext } from "react";
import type { PunchAssetStore } from "./types";

export const AssetStoreContext = createContext<PunchAssetStore | null>(null);

export const useAssetStore = () => {
  return useContext(AssetStoreContext);
};
