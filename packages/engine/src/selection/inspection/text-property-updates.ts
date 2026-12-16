import {
  areLocalFontsEqual,
  type LocalFontDescriptor,
  type NodeDocument,
} from "@punchpress/punch-schema";
import { remapCharacterStyles } from "../../nodes";

export const changeText = (node: NodeDocument, value: unknown) =>
  node.type === "text"
    ? {
        text: value,
        characterStyles: remapCharacterStyles(
          node.characterStyles,
          node.text,
          String(value)
        ),
      }
    : {};

export const changeFont = (node: NodeDocument, value: unknown) => {
  if (
    node.type !== "text" ||
    !node.characterStyles?.some((style) => style.alternate) ||
    areLocalFontsEqual(node.font, value as LocalFontDescriptor)
  )
    return { font: value };
  const characterStyles = node.characterStyles.map((style) => {
    const next = { ...style };
    delete next.alternate;
    return next;
  });
  return { font: value, characterStyles };
};
