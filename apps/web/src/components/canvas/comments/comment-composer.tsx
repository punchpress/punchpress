import { useState } from "react";
import { ArrowUpIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";

// Plain-text comment input. Enter posts, Shift+Enter breaks the line.
export const CommentComposer = ({
  label,
  onSubmit,
  placeholder,
}: {
  label: string;
  onSubmit: (body: string) => void;
  placeholder: string;
}) => {
  const [body, setBody] = useState("");
  const canSubmit = body.trim().length > 0;

  const submit = () => {
    if (canSubmit) {
      onSubmit(body.trim());
      setBody("");
    }
  };

  return (
    <div className="flex items-end gap-1.5 p-2">
      <textarea
        aria-label={placeholder}
        autoFocus
        className="text-foreground placeholder:text-muted-foreground max-h-32 min-h-(--menu-item-height) flex-1 resize-none rounded-(--chrome-radius) border border-(--control-border) bg-(--control-surface) px-(--menu-item-px) py-1 text-(length:--chrome-text) outline-none focus-visible:border-(--control-border-focus)"
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        rows={1}
        value={body}
      />
      <Button
        aria-label={label}
        disabled={!canSubmit}
        onClick={submit}
        size="icon-chrome"
        title={label}
      >
        <ArrowUpIcon />
      </Button>
    </div>
  );
};
