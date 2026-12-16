import {
  createLocalFontOption,
  type LocalFontOption,
  type TextNodeDocument,
} from "@punchpress/punch-schema";
import { useMemo } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import type { FontLibrary } from "@/platform/font-library";
import { filterFonts, indexFonts } from "./catalog";
import { specimenLayout } from "./specimen-layout";

interface DerivedFontBrowserParams {
  category: string;
  columns: 1 | 2 | 3;
  current: string | undefined;
  family: string;
  fonts: LocalFontOption[];
  inspecting: boolean;
  library: FontLibrary;
  page: "Browse" | "Glyphs" | "Replace";
  query: string;
  sample: string;
  scope: string;
  size: number;
  source: string | undefined;
}

export const useDerivedFontBrowserData = ({
  category,
  columns,
  current,
  family,
  fonts,
  inspecting,
  library,
  page,
  query,
  sample,
  scope,
  size,
  source,
}: DerivedFontBrowserParams) => {
  const editor = useEditor();
  const node: TextNodeDocument | null = useEditorValue((e) => {
    const selected = e.nodes.get(e.selection.id);
    return selected?.type === "text" ? selected : null;
  });
  const nodes = useEditorValue((e) => e.nodes.all);
  const usage = useMemo(() => editor.nodes.fonts.usage(nodes), [editor, nodes]);
  const copy = sample || node?.text || "Aa Bb 123";
  const letters = useMemo(
    () => Array.from(new Set([...copy].filter((char) => char.trim()))),
    [copy]
  );
  const index = useMemo(() => indexFonts(fonts), [fonts]);
  const sourceEntry = usage.find(
    (item) => createLocalFontOption(item.font).id === source
  );
  const ids = useMemo(() => {
    if (scope === "Favorites") return library.favorites;
    if (scope === "Recent") return library.recent;
    if (scope === "In document")
      return usage.map((item) => createLocalFontOption(item.font).id);
    return library.collections.find(
      (item) => "Collection · " + item.name === scope
    )?.ids;
  }, [library, scope, usage]);
  const rows = useMemo(
    () =>
      filterFonts(index, {
        ids,
        category,
        family,
        query,
        current,
        group: page !== "Replace",
      }),
    [index, ids, category, family, query, current, page]
  );
  const familySize = index.families.get(family)?.length ?? 0;
  const layout = useMemo(
    () => specimenLayout(copy, columns, size, inspecting),
    [copy, columns, size, inspecting]
  );
  const { collectionFontIds, favoriteIds } = useMemo(() => {
    const collections = new Set<string>();
    for (const collection of library.collections) {
      for (const id of collection.ids) collections.add(id);
    }
    return {
      collectionFontIds: collections,
      favoriteIds: new Set(library.favorites),
    };
  }, [library]);

  return {
    byId: index.byId,
    collectionFontIds,
    familySize,
    favoriteIds,
    layout,
    letters,
    node,
    rows,
    sourceEntry,
    usage,
  };
};
