import {
  areLocalFontsEqual,
  createLocalFontDescriptor,
  getLocalFontId,
  type LocalFontDescriptor,
  type TextNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { normalizeCharacterStyles } from "../text/character-styles";
import { getAlternates } from "./open-type-alternates";
import type { OpenTypeFont } from "./opentype-types";

interface InspectedGlyph {
  offset: number;
  path: string;
}

interface RenderedAlternate {
  key: string;
  path: string;
  tag: string;
  viewBox: string;
}

const inspectedGlyphCache = new WeakMap<
  OpenTypeFont,
  Map<string, InspectedGlyph | null>
>();
const renderedAlternatesCache = new WeakMap<
  OpenTypeFont,
  Map<string, RenderedAlternate[]>
>();

export const createFontDiscovery = (editor: Editor) => {
  let browsingId: string | null = null;
  let preview: TextNodeDocument | null = null;
  let source: TextNodeDocument | null = null;
  const selected = () => {
    const node = editor.nodes.get(editor.selection.id);
    return node?.type === "text" && editor.selection.ids.length === 1
      ? node
      : null;
  };
  const alternates = (index: number) => {
    const node = selected();
    const font = node && editor.fonts.getLoadedFont(node.font);
    const character = node && [...node.text][index];
    if (!font || !character) return [];
    let byChar = renderedAlternatesCache.get(font);
    const cached = byChar?.get(character);
    if (cached) return cached;
    const computed = getAlternates(font, character).map(
      ({ key, tag, glyph }) => {
        const path = glyph.getPath(0, 0, 100);
        const { x1, y1, x2, y2 } = path.getBoundingBox();
        return {
          key,
          tag,
          path: path.toPathData(2),
          viewBox: [x1 - 4, y1 - 4, x2 - x1 + 8, y2 - y1 + 8].join(" "),
        };
      }
    );
    if (!byChar) {
      byChar = new Map();
      renderedAlternatesCache.set(font, byChar);
    }
    byChar.set(character, computed);
    return computed;
  };
  return {
    browse() {
      browsingId = selected()?.id ?? null;
      editor.selection.preview.notifyInteractionChanged();
      return () => {
        browsingId = null;
        source = null;
        preview = null;
        editor.selection.preview.notifyInteractionChanged();
      };
    },
    isBrowsing() {
      return Boolean(browsingId && editor.selection.id === browsingId);
    },
    isAuditioningFont(fontId: string) {
      return Boolean(
        preview &&
        selected() === source &&
        getLocalFontId(preview.font) === fontId
      );
    },
    audition(font: LocalFontDescriptor | null) {
      const node = selected();
      source = font ? node : null;
      preview =
        node && font && !areLocalFontsEqual(font, node.font)
          ? {
              ...node,
              font: createLocalFontDescriptor(font),
              characterStyles: node.characterStyles?.map(
                ({ kerning, baselineShift }) => ({ kerning, baselineShift })
              ),
            }
          : null;
      if (preview) editor.fonts.preloadFont(preview.font);
      editor.selection.preview.notifyInteractionChanged();
    },
    getAudition(id: string) {
      return preview?.id === id &&
        selected() === source &&
        editor.fonts.getLoadedFont(preview.font)
        ? preview
        : null;
    },
    usage(nodes = editor.nodes.all) {
      const counts = new Map<
        string,
        { font: LocalFontDescriptor; count: number }
      >();
      for (const node of nodes) {
        if (node.type !== "text") continue;
        const id = getLocalFontId(node.font);
        const entry = counts.get(id);
        if (entry) entry.count++;
        else counts.set(id, { font: node.font, count: 1 });
      }
      return [...counts.values()];
    },
    replace(from: LocalFontDescriptor, to: LocalFontDescriptor) {
      if (areLocalFontsEqual(from, to) || !editor.fonts.getLoadedFont(to))
        return false;
      const ids = editor.nodes.all
        .filter(
          (node) => node.type === "text" && areLocalFontsEqual(node.font, from)
        )
        .map((node) => node.id);
      return (
        ids.length > 0 &&
        editor.selection.setProperty("font", createLocalFontDescriptor(to), ids)
      );
    },
    inspect(font: LocalFontDescriptor, character: string) {
      const face = editor.fonts.getLoadedFont(font);
      if (!face || !character) return null;
      let byChar = inspectedGlyphCache.get(face);
      if (byChar?.has(character)) {
        return byChar.get(character) ?? null;
      }
      const glyph = face.charToGlyph(character);
      let result: InspectedGlyph | null = null;
      if (glyph.index) {
        const path = glyph.getPath(0, 0, 68);
        const bounds = path.getBoundingBox();
        result = {
          path: path.toPathData(2),
          offset: -(bounds.x1 + bounds.x2) / 2,
        };
      }
      if (!byChar) {
        byChar = new Map();
        inspectedGlyphCache.set(face, byChar);
      }
      byChar.set(character, result);
      return result;
    },
    glyphs() {
      const node = selected();
      const font = node && editor.fonts.getLoadedFont(node.font);
      const map = font?.tables?.cmap?.glyphIndexMap;
      return map
        ? Object.keys(map)
            .map(Number)
            .filter(
              (code) =>
                map[code] &&
                code >= 32 &&
                code <= 0x10ffff &&
                !(code >= 0xd800 && code <= 0xdfff) &&
                !(code >= 127 && code <= 159)
            )
        : [];
    },
    alternates,
    applyAlternate(index: number, key?: string) {
      const node = selected();
      if (
        !node ||
        ![...node.text][index] ||
        (key && !alternates(index).some((item) => item.key === key))
      )
        return false;
      const styles = Array.from(node.text, (_, position) => ({
        ...node.characterStyles?.[position],
      }));
      styles[index] = { ...styles[index], alternate: key };
      editor.nodes.update(node.id, {
        characterStyles: normalizeCharacterStyles(styles, styles.length),
      });
      return true;
    },
    insertGlyph(index: number, character: string) {
      const node = selected();
      if (
        !node ||
        !Number.isInteger(index) ||
        index < 0 ||
        [...character].length !== 1 ||
        !editor.fonts.getLoadedFont(node.font)?.charToGlyph(character).index
      )
        return false;
      const chars = [...node.text];
      if (index > chars.length) return false;
      const styles = chars.map((_, position) => ({
        ...node.characterStyles?.[position],
      }));
      styles.splice(index, 0, {});
      chars.splice(index, 0, character);
      editor.nodes.update(node.id, {
        text: chars.join(""),
        characterStyles: normalizeCharacterStyles(styles, chars.length),
      });
      return true;
    },
  };
};
