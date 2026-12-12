import { Button } from "@/components/ui/button";
import { useCopyText } from "@/platform/use-copy-text";

export const CopyButton = ({
  label,
  text,
}: {
  label: string;
  text: string;
}) => {
  const { copy, copyState } = useCopyText();
  const title = copyState === "failed" ? "Clipboard access failed" : label;

  return (
    <Button
      aria-label={label}
      className="min-w-16"
      onClick={() => copy(text)}
      size="chrome"
      title={title}
      variant="outline"
    >
      {copyState === "copied" ? "Copied" : "Copy"}
    </Button>
  );
};
