import type { LocalFontCatalogState } from "@punchpress/punch-schema";
import type { EditorStoreSet } from "./editor-store-types";

export const createFontStoreActions = (set: EditorStoreSet) => {
  return {
    bumpFontRevision: () => {
      set((state) => ({
        fontRevision: state.fontRevision + 1,
      }));
    },

    setFontCatalogState: (
      fontCatalogState: LocalFontCatalogState,
      fontCatalogError = ""
    ) => {
      set(() => ({
        fontCatalogError,
        fontCatalogState,
      }));
    },
  };
};
