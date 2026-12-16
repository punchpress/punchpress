import { ChevronLeftIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { ActiveFilters, FilterButton } from "./font-filters";
import { useBrowser } from "./use-font-browser";

export const FontTools = () => {
  const b = useBrowser();
  if (b.family)
    return (
      <>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            className="min-w-0 flex-1 justify-start"
            aria-label="Back to fonts"
            onClick={() => b.openFamily("")}
          >
            <ChevronLeftIcon />
            <span className="truncate">{b.family}</span>
            <span className="text-muted-foreground ms-auto">
              {b.familySize} styles
            </span>
          </Button>
          <PreviewButton />
        </div>
        {b.options && <PreviewFields />}
        <Letters />
      </>
    );
  return (
    <>
      <div className="flex items-center justify-between gap-0.5">
        <FilterButton field="library" label="Collections" />
        <FilterButton field="style" label="Styles" />
        {!b.quick && (
          <>
            <PreviewButton />
            <Button
              variant="ghost"
              size="field"
              disabled={!b.node}
              onClick={() => b.changePage("Glyphs")}
            >
              Glyphs
            </Button>
            <Button
              variant="ghost"
              size="field"
              disabled={!b.node}
              onClick={() => b.changePage("Replace")}
            >
              Replace
            </Button>
          </>
        )}
      </div>
      {!b.panel && <ActiveFilters />}
      {!b.quick && !b.panel && b.options && <PreviewFields />}
      {b.inspecting && !b.panel && <Letters />}
    </>
  );
};
const PreviewButton = () => {
  const b = useBrowser();
  return (
    <Button
      variant={b.options && !b.panel ? "outline" : "ghost"}
      size="field"
      aria-expanded={b.options && !b.panel}
      onClick={() => {
        b.setFiling(null);
        b.setPanel(null);
        b.setOptions(Boolean(b.panel) || !b.options);
        b.focusSearch();
      }}
    >
      Preview
    </Button>
  );
};
const PreviewFields = () => {
  const b = useBrowser();
  return (
    <div className="flex gap-1">
      <Input
        nativeInput
        aria-label="Preview text"
        placeholder={b.node?.text || "Preview text"}
        value={b.sample}
        className="min-w-0 flex-1"
        onChange={(e) => b.setSample(e.target.value)}
      />
      <div className="w-16">
        <ScrubSlider
          size="field"
          ariaLabel="Preview size"
          formatValue={(v) => v + " px"}
          min={14}
          max={64}
          value={b.size}
          onValueChange={b.setSize}
        />
      </div>
      {!b.family && (
        <Button
          variant={b.inspecting ? "default" : "outline"}
          aria-pressed={b.inspecting}
          onClick={() => b.setInspect(!b.inspecting)}
        >
          Inspect letters
        </Button>
      )}
    </div>
  );
};
const Letters = () => {
  const b = useBrowser();
  return (
    <div className="flex shrink-0 items-center gap-0.5 overflow-x-auto">
      <span className="text-foreground/75 me-1 text-(length:--chrome-text-sm)">
        Letter
      </span>
      {b.letters.map((letter) => (
        <Button
          size="toolbar"
          key={letter}
          aria-pressed={letter === b.letter}
          variant={letter === b.letter ? "default" : "outline"}
          onClick={() => {
            b.setLetter(letter);
            b.focusSearch();
          }}
        >
          {letter}
        </Button>
      ))}
    </div>
  );
};
