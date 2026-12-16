import { ChevronLeftIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { FilterButton } from "./font-filters";
import { FontSearch } from "./font-search";
import { useBrowser } from "./use-font-browser";

export const BrowserControls = ({
  input,
}: {
  input: React.RefObject<HTMLInputElement | null>;
}) => {
  const b = useBrowser();
  return (
    <>
      {b.page === "Replace" && <ReplaceControls />}
      <FontSearch input={input} />
      {b.page === "Browse" && b.family && (
        <Button
          type="button"
          className="justify-start"
          variant="outline"
          onClick={() => {
            b.reset();
            input.current?.focus();
          }}
        >
          <ChevronLeftIcon />
          <span className="truncate">{b.family}</span> · {b.rows.length} styles
        </Button>
      )}
      {b.page === "Browse" && b.options && (
        <>
          {!b.family && (
            <div className="grid grid-cols-2 gap-1.5">
              <FilterButton
                field="library"
                label="Font library"
                value={b.scope.replace("Collection · ", "")}
              />
              <FilterButton
                field="style"
                label="Style filter"
                value={b.category}
              />
            </div>
          )}
          {!b.quick && !b.panel && (
            <div className="grid grid-cols-[minmax(0,1fr)_72px] items-center gap-1.5">
              <Input
                nativeInput
                aria-label="Preview text"
                placeholder={b.node?.text || "Preview text"}
                value={b.sample}
                onChange={(event) => b.setSample(event.target.value)}
              />
              <ScrubSlider
                size="field"
                ariaLabel="Preview size"
                formatValue={(value) => value + " px"}
                min={14}
                max={64}
                value={b.size}
                onValueChange={b.setSize}
              />
            </div>
          )}
          {!b.panel && (
            <div className="flex gap-1">
              {!b.quick && (
                <Button
                  variant={b.inspecting ? "default" : "outline"}
                  aria-pressed={b.inspecting}
                  onClick={() => b.setInspect(!b.inspecting)}
                >
                  Inspect letters
                </Button>
              )}
              <Button
                variant="outline"
                disabled={!b.node}
                onClick={() => b.changePage("Glyphs")}
              >
                Glyphs
              </Button>
              <Button
                variant="outline"
                disabled={!b.node}
                onClick={() => b.changePage("Replace")}
              >
                Replace
              </Button>
            </div>
          )}
        </>
      )}
      {b.inspecting && !b.panel && (
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto">
          <span className="text-foreground/75 me-1 text-(length:--chrome-text-sm)">
            Letter
          </span>
          {b.letters.map((letter) => (
            <Button
              type="button"
              size="toolbar"
              key={letter}
              aria-pressed={letter === b.letter}
              variant={letter === b.letter ? "default" : "outline"}
              onClick={() => b.setLetter(letter)}
            >
              {letter}
            </Button>
          ))}
        </div>
      )}
    </>
  );
};

const ReplaceControls = () => {
  const b = useBrowser();
  const target = b.target;
  const status = useEditorValue(
    (e) => target && e.nodes.fonts.getPreviewState(target)
  );
  const count = b.sourceEntry?.count ?? 0;
  return (
    <div className="flex flex-col gap-1.5">
      <FilterButton
        field="source"
        label="Find font"
        value={"Find · " + (b.sourceEntry?.font.fullName ?? "Choose a font")}
      />
      <div className="flex items-center justify-between gap-2">
        <span className="truncate" title={target?.fullName}>
          {target?.fullName ?? "Choose a replacement below"}
        </span>
        <Button
          type="button"
          disabled={
            !count || !target || target.id === b.source || status !== "ready"
          }
          onClick={b.replace}
        >
          Replace {count} {count === 1 ? "layer" : "layers"}
        </Button>
      </div>
      <span className="text-muted-foreground text-(length:--chrome-text-sm)">
        {status === "error"
          ? "Font unavailable. Choose another face."
          : "Entire document, including hidden text. Exact style only."}
      </span>
    </div>
  );
};
