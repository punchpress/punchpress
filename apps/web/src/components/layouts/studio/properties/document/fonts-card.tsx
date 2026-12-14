import { getLocalFontId } from "@punchpress/punch-schema";
import { WarningIcon } from "@/components/icons/status";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { StudioCard } from "../studio-card";

export const FontsCard = () => {
  const fonts = useEditorValue((editor, state) => {
    const seen = new Set<string>();
    const missing: string[] = [];
    for (const node of state.nodes) {
      if (node.type !== "text" || !node.font) {
        continue;
      }
      const id = getLocalFontId(node.font);
      if (seen.has(id)) {
        continue;
      }
      seen.add(id);
      if (editor.nodes.fonts.getAvailability(node.font) === "missing") {
        missing.push(node.font.fullName);
      }
    }
    return missing.sort();
  }) as string[];

  if (!fonts.length) {
    return null;
  }
  return (
    <StudioCard icon={WarningIcon} title="Missing fonts">
      <ul className="text-muted-foreground text-(length:--chrome-text)">
        {fonts.map((name) => (
          <li className="truncate" key={name} title={name}>
            {name}
          </li>
        ))}
      </ul>
    </StudioCard>
  );
};
