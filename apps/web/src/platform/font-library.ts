type Collection = { name: string; ids: string[] };
export interface FontLibrary {
  quickPicker?: boolean;
  columns?: 1 | 2 | 3;
  favorites: string[];
  recent: string[];
  collections: Collection[];
}

const storageKey = "punchpress.font-library.v1";
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

export const readLibrary = (): FontLibrary => {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (
      strings(data?.favorites) &&
      strings(data?.recent) &&
      Array.isArray(data?.collections) &&
      data.collections.every(
        (item: Collection) => typeof item.name === "string" && strings(item.ids)
      )
    )
      return data;
  } catch {
    return emptyLibrary();
  }
  return emptyLibrary();
};

const emptyLibrary = () => ({ favorites: [], recent: [], collections: [] });

export const saveLibrary = (library: FontLibrary) => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(library));
    return true;
  } catch {
    return false;
  }
};
