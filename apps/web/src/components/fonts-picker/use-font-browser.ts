import {
  createLocalFontOption,
  type LocalFontCatalogState,
  type LocalFontOption,
} from "@punchpress/punch-schema";
import { createContext, useContext, useMemo, useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import {
  usePendingChoice,
  useFontAudition,
} from "@/editor-react/use-font-audition";
import {
  readLibrary,
  saveLibrary,
  type FontLibrary,
} from "@/platform/font-library";
import { filterFonts, indexFonts } from "./catalog";
import { specimenLayout } from "./specimen-layout";

export interface PickerProps {
  fonts: LocalFontOption[];
  onRequestFonts?: () => void;
  onValueChange: (font: LocalFontOption) => void;
  state: LocalFontCatalogState;
  stateMessage?: string;
  value: LocalFontOption | null;
}

type Page = "Browse" | "Glyphs" | "Replace";

export const toggleId = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];

export const useBrowserState = (
  props: PickerProps,
  close: () => void,
  focusSearch: () => void
) => {
  const editor = useEditor();
  const node = useEditorValue((e) => {
    const selected = e.nodes.get(e.selection.id);
    return selected?.type === "text" ? selected : null;
  });
  const nodes = useEditorValue((e) => e.nodes.all);
  const usage = useMemo(() => editor.nodes.fonts.usage(nodes), [editor, nodes]);
  const [library, setLibrary] = useState(readLibrary);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState<Page>("Browse");
  const [search, setSearch] = useState("");
  const [styleSearch, setStyleSearch] = useState("");
  const [sample, setSample] = useState("");
  const [letter, setLetter] = useState("");
  const [size, setSize] = useState(22);
  const [filing, setFiling] = useState<LocalFontOption | null>(null);
  const [panel, setPanel] = useState<"library" | "style" | "source" | null>(
    null
  );
  const [options, setOptions] = useState(false);
  const [original, setOriginal] = useState(false);
  const [inspect, setInspect] = useState(false);
  const [family, setFamily] = useState("");
  const query = family ? styleSearch : search;
  const setQuery = family ? setStyleSearch : setSearch;
  const quick = !family && page === "Browse" && library.quickPicker === true;
  const inspecting =
    Boolean(family) || (inspect && !quick && page === "Browse");
  const copy = sample || node?.text || "Aa Bb 123";
  const letters = useMemo(
    () => Array.from(new Set([...copy].filter((char) => char.trim()))),
    [copy]
  );
  const sheetColumns =
    library.columns === 1 || library.columns === 3 ? library.columns : 2;
  const columns = quick ? 1 : sheetColumns;
  const [scope, setScope] = useState("All fonts");
  const [category, setCategory] = useState("All styles");

  const [source, setSource] = useState(props.value?.id);
  const [target, setTarget] = useState<LocalFontOption | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const [candidate, setActive] = useState<LocalFontOption | null>(null);
  const index = useMemo(() => indexFonts(props.fonts), [props.fonts]);
  const sourceEntry = usage.find(
    (item) => createLocalFontOption(item.font).id === source
  );
  const current = props.value?.id;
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
  const active =
    candidate && rows.some((row) => row.font.id === candidate.id)
      ? candidate
      : null;
  useFontAudition(node?.id, page === "Browse" && !original ? active : null);
  const save = (next: FontLibrary) => {
    setLibrary(next);
    setFailed(!saveLibrary(next));
  };
  const showScope = (value: string) => {
    setPanel(null);
    setFiling(null);
    setActive(null);
    setFamily("");
    setStyleSearch("");
    setScope(value);
    focusSearch();
  };
  const reset = () => {
    setFiling(null);
    setPanel(null);
    setFamily("");
    setStyleSearch("");
    setSearch("");
    setCategory("All styles");
    setScope("All fonts");
    setActive(null);
  };
  const changePage = (next: Page) => {
    reset();
    setPage(next);
  };
  const finish = (font: LocalFontOption) => {
    save({
      ...library,
      recent: [font.id, ...library.recent.filter((id) => id !== font.id)].slice(
        0,
        32
      ),
    });
    close();
  };
  const { pending, request } = usePendingChoice(
    node,
    page + ":" + family,
    (font) => {
      if (current !== font.id) props.onValueChange(font);
      finish(font);
    }
  );
  const choose = (font: LocalFontOption) => {
    if (editor.nodes.fonts.getPreviewState(font) === "error") return;
    if (page === "Replace") {
      setTarget(font);
      editor.nodes.fonts.preloadOptions([font]);
      return;
    }
    request(font);
  };
  const replace = () => {
    if (
      sourceEntry &&
      target &&
      editor.nodes.fonts.replace(sourceEntry.font, target)
    )
      finish(target);
  };
  return {
    props,
    filing,
    setFiling,
    panel,
    setPanel,
    showScope,
    byId: index.byId,
    page,
    changePage,
    focusSearch,
    node,
    library,
    save,
    pending,
    failed,
    query,
    setQuery,
    sample,
    setSample,
    size,
    setSize,
    scope,
    category,
    setCategory,
    family,
    familySize,
    openFamily: (name: string) => {
      setActive(null);
      setKeyboard(false);
      setFiling(null);
      setStyleSearch("");
      setFamily(name);
      focusSearch();
    },
    options,
    setOptions,
    quick,
    columns,
    ...layout,
    detailHeight: inspecting ? (familySize > 4 ? 64 : 96) : 0,
    inspecting,
    setInspect,
    setOriginal,
    active,
    keyboard,
    setKeyboard,
    setActive,
    rows,
    choose,
    usage,
    source,
    sourceEntry,
    setSource,
    target,
    replace,
    letters,
    letter: letters.includes(letter) ? letter : letters[0],
    setLetter,
  };
};

export const BrowserContext = createContext<ReturnType<
  typeof useBrowserState
> | null>(null);
export const useBrowser = () => {
  const value = useContext(BrowserContext);
  if (!value) throw new Error("Font browser is not mounted");
  return value;
};
