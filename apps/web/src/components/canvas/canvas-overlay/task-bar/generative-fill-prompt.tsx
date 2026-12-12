import { LoadingIcon } from "@/components/icons/status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { useGenerativeFill } from "./use-generative-fill";

export const GenerativeFillPrompt = ({
  fill,
}: {
  fill: ReturnType<typeof useGenerativeFill>;
}) => {
  const { state } = fill;

  if (state.phase === "pending") {
    return (
      <div className="flex items-center gap-2 ps-2 text-(length:--chrome-text)">
        <LoadingIcon className="text-muted-foreground size-(--chrome-icon) animate-spin" />
        <span className="text-muted-foreground max-w-60 truncate">
          {state.prompt ? `Generating “${state.prompt}”` : "Generating"}
        </span>
        <Button onClick={fill.cancel} size="toolbar" variant="ghost">
          Cancel
        </Button>
      </div>
    );
  }

  const prompt = state.phase === "prompting" ? state.prompt : "";

  return (
    <form
      className="flex items-center gap-(--toolbar-pad)"
      onSubmit={(event) => {
        event.preventDefault();
        void fill.generate();
      }}
    >
      <Input
        aria-label="Generative Fill prompt"
        autoFocus
        className="w-64"
        nativeInput
        onChange={(event) => fill.setPrompt(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            fill.close();
          }
        }}
        placeholder="Describe what to generate (optional)"
        value={prompt}
      />
      <Button size="toolbar" type="submit">
        Generate
      </Button>
      <Button onClick={fill.close} size="toolbar" type="button" variant="ghost">
        Cancel
      </Button>
    </form>
  );
};
