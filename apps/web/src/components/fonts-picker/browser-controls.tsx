import { Button } from "@/components/ui/button";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { FilterButton } from "./font-filters";
import { FontSearch } from "./font-search";
import { FontTools } from "./font-tools";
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
      {b.page === "Browse" && <FontTools />}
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
