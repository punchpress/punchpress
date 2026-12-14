import {
  areLocalFontsEqual,
  createLocalFontOption,
  getLocalFontLabel,
  getLocalFontSearchText,
  type LocalFontCatalogState,
  type LocalFontOption,
} from "@punchpress/punch-schema";
import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { ChevronDownIcon, SearchIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { selectTriggerVariants } from "@/components/ui/select";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { FontPickerOptionList } from "./font-picker-option-list";

interface FontPickerProps {
  fonts: LocalFontOption[];
  onRequestFonts?: () => void;
  onValueChange: (font: LocalFontOption) => void;
  state: LocalFontCatalogState;
  stateMessage?: string;
  value: LocalFontOption | null;
}

const getEmptyStateCopy = (state: LocalFontCatalogState, stateMessage = "") => {
  if (state === "loading") {
    return "Loading local fonts…";
  }

  if (state === "action-required") {
    return "Enable local font access to browse installed fonts.";
  }

  if (state === "permission-denied") {
    return stateMessage || "Local font access was denied.";
  }

  if (state === "unsupported") {
    return stateMessage || "Local font access is not supported here.";
  }

  if (state === "error") {
    return stateMessage || "Unable to load local fonts.";
  }

  return "No fonts matched your search.";
};

export const FontPicker = ({
  fonts,
  onRequestFonts,
  onValueChange,
  state,
  stateMessage = "",
  value,
}: FontPickerProps) => {
  const editor = useEditor();
  useEditorValue((currentEditor) => currentEditor.nodes.fonts.revision);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const handleOpenChange = (nextOpen: boolean) => {
    setIsOpen(nextOpen);
    if (!nextOpen) {
      setQuery("");
    }
  };

  const searchInputRef = useCallback((node: HTMLInputElement | null) => {
    node?.focus();
  }, []);

  const filteredFonts = useMemo(() => {
    return fonts.filter((font) => {
      return deferredQuery.length === 0
        ? true
        : getLocalFontSearchText(font).includes(deferredQuery);
    });
  }, [deferredQuery, fonts]);
  const selectedFont = useMemo(() => {
    return (
      fonts.find((font) => areLocalFontsEqual(font, value)) ||
      (value ? createLocalFontOption(value) : null)
    );
  }, [fonts, value]);

  const showActionButton =
    (state === "action-required" ||
      state === "permission-denied" ||
      state === "error") &&
    typeof onRequestFonts === "function";
  const emptyStateCopy = getEmptyStateCopy(
    filteredFonts.length === 0 ? state : "ready",
    stateMessage
  );
  const selectedFontIsReady = selectedFont
    ? editor.nodes.fonts.getPreviewState(selectedFont) === "ready"
    : false;

  return (
    <Popover onOpenChange={handleOpenChange} open={isOpen}>
      <PopoverTrigger
        className={selectTriggerVariants({ size: "field" })}
        type="button"
      >
        <span
          className="flex-1 truncate"
          style={
            selectedFont && selectedFontIsReady
              ? {
                  fontFamily: editor.nodes.fonts.getPreviewFamily(selectedFont),
                }
              : undefined
          }
        >
          {selectedFont ? getLocalFontLabel(selectedFont) : "Choose a font"}
        </span>
        <ChevronDownIcon className="size-3.5 opacity-80" />
      </PopoverTrigger>

      {isOpen ? (
        <PopoverContent
          align="end"
          className="w-[22rem] max-w-[min(22rem,calc(100vw-2rem))] overflow-hidden"
          initialFocus={false}
          sideOffset={4}
          variant="flush"
        >
          <div className="border-border border-b px-2 py-2">
            <div className="relative block">
              <SearchIcon className="text-muted-foreground/80 pointer-events-none absolute start-(--menu-item-px) top-1/2 z-10 size-(--chrome-icon) -translate-y-1/2" />
              <Input
                aria-label="Search fonts"
                className="[&_input]:ps-[calc(var(--menu-item-px)+var(--chrome-icon)+--spacing(1.5))]"
                nativeInput
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    handleOpenChange(false);
                    return;
                  }

                  event.stopPropagation();
                }}
                placeholder="Search fonts"
                ref={searchInputRef}
                value={query}
              />
            </div>
          </div>

          <FontPickerOptionList
            emptyStateCopy={emptyStateCopy}
            fonts={filteredFonts}
            isOpen={isOpen}
            onSelect={(font) => {
              onValueChange(font);
              handleOpenChange(false);
            }}
            selectedFont={selectedFont}
          />

          {showActionButton ? (
            <div className="border-border border-t p-2">
              <Button
                onClick={() => {
                  onRequestFonts();
                }}
                size="chrome"
                type="button"
                variant="outline"
              >
                {state === "action-required"
                  ? "Enable local fonts"
                  : "Retry local fonts"}
              </Button>
            </div>
          ) : null}
        </PopoverContent>
      ) : null}
    </Popover>
  );
};
