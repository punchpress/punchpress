import type {
  LocalFontCatalogState,
  LocalFontOption,
} from "@punchpress/punch-schema";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { useEditor } from "@/editor-react/use-editor";
import {
  useFontAudition,
  usePendingChoice,
} from "@/editor-react/use-font-audition";
import {
  type FontLibrary,
  readLibrary,
  saveLibrary,
} from "@/platform/font-library";
import { useDerivedFontBrowserData } from "./use-derived-font-browser-data";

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
  const sheetColumns =
    library.columns === 1 || library.columns === 3 ? library.columns : 2;
  const columns: 1 | 2 | 3 = quick ? 1 : sheetColumns;
  const [scope, setScope] = useState("All fonts");
  const [category, setCategory] = useState("All styles");
  const [source, setSource] = useState(props.value?.id);
  const [target, setTarget] = useState<LocalFontOption | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const [candidate, setActive] = useState<LocalFontOption | null>(null);
  const current = props.value?.id;
  const {
    byId,
    collectionFontIds,
    familySize,
    favoriteIds,
    layout,
    letters,
    node,
    rows,
    sourceEntry,
    usage,
  } = useDerivedFontBrowserData({
    category,
    columns,
    current,
    family,
    fonts: props.fonts,
    inspecting,
    library,
    page,
    query,
    sample,
    scope,
    size,
    source,
  });
  const active =
    candidate && rows.some((row) => row.font.id === candidate.id)
      ? candidate
      : null;
  useFontAudition(node?.id, page === "Browse" && !original ? active : null);
  const save = useCallback((next: FontLibrary) => {
    setLibrary(next);
    setFailed(!saveLibrary(next));
  }, []);
  const finish = useCallback(
    (font: LocalFontOption) => {
      save({
        ...library,
        recent: [
          font.id,
          ...library.recent.filter((id) => id !== font.id),
        ].slice(0, 32),
      });
      close();
    },
    [close, library, save]
  );
  const commitChoice = useCallback(
    (font: LocalFontOption) => {
      if (current !== font.id) props.onValueChange(font);
      finish(font);
    },
    [current, finish, props]
  );
  const { pending, request } = usePendingChoice(
    node,
    page + ":" + family,
    commitChoice
  );
  const detailHeight = inspecting ? (familySize > 4 ? 64 : 96) : 0;
  const resolvedLetter = letters.includes(letter) ? letter : letters[0];
  const activeState = useMemo(() => ({ active, keyboard }), [active, keyboard]);
  const browser = useMemo(() => {
    const showScope = (value: string) => {
      setPanel(null);
      setFiling(null);
      setActive(null);
      setFamily("");
      setStyleSearch("");
      setScope(value);
      focusSearch();
    };
    const changePage = (next: Page) => {
      setFiling(null);
      setPanel(null);
      setFamily("");
      setStyleSearch("");
      setSearch("");
      setCategory("All styles");
      setScope("All fonts");
      setActive(null);
      setPage(next);
    };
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
      byId,
      page,
      changePage,
      focusSearch,
      node,
      library,
      favoriteIds,
      collectionFontIds,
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
      detailHeight,
      inspecting,
      setInspect,
      setOriginal,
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
      letter: resolvedLetter,
      setLetter,
    };
  }, [
    byId,
    category,
    collectionFontIds,
    columns,
    detailHeight,
    editor,
    failed,
    family,
    familySize,
    favoriteIds,
    filing,
    finish,
    focusSearch,
    inspecting,
    layout,
    letters,
    library,
    node,
    options,
    page,
    panel,
    pending,
    props,
    query,
    quick,
    request,
    resolvedLetter,
    rows,
    sample,
    save,
    scope,
    setQuery,
    size,
    source,
    sourceEntry,
    target,
    usage,
  ]);

  return { activeState, browser };
};

type BrowserState = ReturnType<typeof useBrowserState>;

export const BrowserContext = createContext<BrowserState["browser"] | null>(
  null
);
export const ActiveFontContext = createContext<
  BrowserState["activeState"] | null
>(null);

export const useBrowser = () => {
  const value = useContext(BrowserContext);
  if (!value) throw new Error("Font browser is not mounted");
  return value;
};

export const useActiveFont = () => {
  const value = useContext(ActiveFontContext);
  if (!value) throw new Error("Font browser is not mounted");
  return value;
};
