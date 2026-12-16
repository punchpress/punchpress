import { useCallback, useRef, useState } from "react";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
} from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { selectTriggerVariants } from "@/components/ui/select";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { BrowserControls } from "./browser-controls";
import { FontFilters } from "./font-filters";
import { FontPickerOptionList } from "./font-picker-option-list";
import { GlyphBrowser } from "./glyph-browser";
import { sheetWidth } from "./specimen-layout";
import {
  ActiveFontContext,
  BrowserContext,
  type PickerProps,
  useBrowserState,
} from "./use-font-browser";

export const FontPicker = (props: PickerProps) => {
  const [open, setOpen] = useState(false);
  const id = useEditorValue((e) => e.selection.id);
  const [initial, setInitial] = useState(id);
  const input = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setOpen(false), []);
  if (initial !== id) {
    setInitial(id);
    setOpen(false);
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={selectTriggerVariants({ size: "field" })}
        type="button"
      >
        <span className="flex-1 truncate">
          {props.value?.fullName ?? "Choose a font"}
        </span>
        <ChevronDownIcon className="size-3.5 opacity-80" />
      </PopoverTrigger>
      {open && <Browser props={props} close={close} input={input} />}
    </Popover>
  );
};

const Browser = ({
  props,
  close,
  input,
}: {
  props: PickerProps;
  close: () => void;
  input: React.RefObject<HTMLInputElement | null>;
}) => {
  const focusSearch = useCallback(() => input.current?.focus(), [input]);
  const { activeState, browser: state } = useBrowserState(
    props,
    close,
    focusSearch
  );
  return (
    <BrowserContext.Provider value={state}>
      <ActiveFontContext.Provider value={activeState}>
        <PopoverContent
          aria-label="Fonts"
          align="end"
          className="max-w-[calc(100vw-16px)] overflow-hidden"
          style={{ width: state.quick ? 222 : sheetWidth }}
          initialFocus={input}
          variant="flush"
          onKeyDownCapture={(event) => {
            if (
              event.key === "Escape" &&
              state.family &&
              !state.filing &&
              !state.panel
            ) {
              event.preventDefault();
              event.stopPropagation();
              state.openFamily("");
              return;
            }
            if (event.key === "Escape" && (state.filing || state.panel)) {
              event.preventDefault();
              event.stopPropagation();
              state.setFiling(null);
              state.setPanel(null);
              state.setActive(null);
              input.current?.focus();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.defaultPrevented) close();
            event.stopPropagation();
          }}
          onKeyUp={(event) => {
            if (event.key === " ") state.setOriginal(false);
          }}
          onBlur={() => state.setOriginal(false)}
        >
          <div
            className="flex max-h-[min(580px,calc(100dvh-206px),var(--available-height))] flex-col gap-1.5 p-2"
            style={{ height: state.family || state.panel ? undefined : 580 }}
          >
            {state.page !== "Browse" && (
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  onClick={() => state.changePage("Browse")}
                >
                  <ChevronLeftIcon />
                  Fonts
                </Button>
                <span className="font-medium">{state.page}</span>
              </div>
            )}
            {state.page === "Glyphs" ? (
              <GlyphBrowser />
            ) : (
              <>
                <BrowserControls input={input} />
                {state.panel ? <FontFilters /> : <FontPickerOptionList />}
              </>
            )}
            {state.pending && (
              <output>Loading {state.pending.fullName}…</output>
            )}
            {state.failed && (
              <output>
                Library changes could not be saved on this device.
              </output>
            )}
            {props.state !== "ready" && (
              <div className="text-muted-foreground flex items-center justify-between gap-2 text-(length:--chrome-text-sm)">
                <span>{props.stateMessage || accessMessage[props.state]}</span>
                {props.onRequestFonts &&
                  props.state !== "unsupported" &&
                  props.state !== "loading" && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={props.onRequestFonts}
                    >
                      {props.state === "action-required"
                        ? "Enable local fonts"
                        : "Retry local fonts"}
                    </Button>
                  )}
              </div>
            )}
          </div>
        </PopoverContent>
      </ActiveFontContext.Provider>
    </BrowserContext.Provider>
  );
};
const accessMessage = {
  "action-required": "Browse installed fonts",
  "permission-denied": "Local font access was denied.",
  unsupported: "Local fonts are unavailable in this browser.",
  error: "Couldn’t read installed fonts.",
  loading: "Loading installed fonts…",
};
