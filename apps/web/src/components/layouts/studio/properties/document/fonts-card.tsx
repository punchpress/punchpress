import { HugeiconsIcon } from "@hugeicons/react";
import { Alert02Icon, TextFontIcon } from "@hugeicons-pro/core-stroke-rounded";
import { getLocalFontId } from "@punchpress/punch-schema";
import { useEditorValue } from "../../../../../editor-react/use-editor-value";
import { StudioCard } from "../studio-card";

// The fonts the document's text uses, flagging any this machine doesn't have.
export const FontsCard = () => {
  const fonts = useEditorValue(selectDocumentFonts);

  if (fonts.length === 0) {
    return null;
  }

  return (
    <StudioCard icon={TextFontIcon} title="Fonts">
      <ul className="flex flex-col gap-1">
        {fonts.map((entry) => {
          const [name, availability] = entry.split(SEPARATOR);
          const isMissing = availability === "missing";

          return (
            <li
              className="text-(length:--chrome-text) flex min-h-(--field-height) items-center justify-between gap-2"
              key={entry}
            >
              <span className="truncate">{name}</span>
              {isMissing ? (
                <span className="flex shrink-0 items-center gap-1 text-destructive-foreground">
                  <HugeiconsIcon
                    icon={Alert02Icon}
                    size={13}
                    strokeWidth={1.8}
                  />
                  Missing
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </StudioCard>
  );
};

const SEPARATOR = "\u0000";

// Strings, so the shallow compare in useEditorValue keeps the list stable.
const selectDocumentFonts = (editor, state) => {
  const entries = new Map<string, string>();

  for (const node of state.nodes) {
    if (node.type !== "text" || !node.font) {
      continue;
    }

    const id = getLocalFontId(node.font);

    if (!entries.has(id)) {
      const availability = editor.getFontAvailability(node.font);
      entries.set(id, `${node.font.fullName}${SEPARATOR}${availability}`);
    }
  }

  return [...entries.values()].sort();
};
