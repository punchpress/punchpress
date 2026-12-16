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
  const [query, setQuery] = useState("");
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
  const quick = page === "Browse" && library.quickPicker === true;
  const inspecting = inspect && !quick && page === "Browse";
  const copy = sample || node?.text || "Aa Bb 123";
  const letters = useMemo(
    () => Array.from(new Set([...copy].filter((char) => char.trim()))),
    [copy]
  );
  const columns = quick ? 1 : inspecting ? 2 : sheetColumns(copy, size);
  const [scope, setScope] = useState("All fonts");
  const [category, setCategory] = useState("All styles");
  const [family, setFamily] = useState("");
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
    setScope(value);
    focusSearch();
  };
  const reset = () => {
    setFiling(null);
    setPanel(null);
    setFamily("");
    setQuery("");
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
  const { pending, request } = usePendingChoice(node, page, (font) => {
    if (current !== font.id) props.onValueChange(font);
    finish(font);
  });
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
    setFamily,
    options,
    setOptions,
    quick,
    columns,
    inspecting,
    setInspect,
    setOriginal,
    active,
    keyboard,
    setKeyboard,
    setActive,
    rows,
    choose,
    reset,
    usage,
    source,
    sourceEntry,
    setSource,
    target,
    replace,
    copy,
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

const sheetColumns = (copy: string, size: number) => {
  let width = 0;
  for (const char of copy) {
    width +=
      size *
      (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(
        char
      )
        ? 1
        : 0.65);
    if (width > 164) return 1;
  }
  return width > 106 ? 2 : 3;
};
