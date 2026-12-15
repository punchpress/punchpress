import type { SvgElement } from "./appearance-elements";

export const createPaintIdAllocator = () => {
  const ids = new Map<string, string>();

  return (key: string) => {
    let id = ids.get(key);

    if (!id) {
      id = `pp-g${ids.size}`;
      ids.set(key, id);
    }

    return id;
  };
};

export const serializeSvgElements = (elements: readonly SvgElement[]) => {
  return elements.map(serializeElement).join("");
};

const serializeElement = (element: SvgElement): string => {
  if (element.rawMarkup !== undefined) {
    return element.rawMarkup;
  }

  const attributes = Object.entries(element.attributes)
    .map(([name, value]) => ` ${name}="${escapeAttribute(value)}"`)
    .join("");
  const children = element.children ?? [];

  if (children.length === 0) {
    return `<${element.tag}${attributes}/>`;
  }

  return `<${element.tag}${attributes}>${children.map(serializeElement).join("")}</${element.tag}>`;
};

const XML_ATTR_ESCAPE_RE = /[&"<>\r\n\t]/;

const escapeAttribute = (value: string) => {
  if (!XML_ATTR_ESCAPE_RE.test(value)) {
    return value;
  }

  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\r", "&#13;")
    .replaceAll("\n", "&#10;")
    .replaceAll("\t", "&#9;");
};
