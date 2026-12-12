import { createId } from "../../../nodes/text/model";
import { importImage } from "./import-image";
import { importShape } from "./import-paths";
import {
  describeElement,
  getElementName,
  type ImportScope,
  type ImportSession,
  isHidden,
} from "./import-session";
import { importText } from "./import-text";
import { applyUseStyle, importUse } from "./import-use";
import { getChildElements, SVG_NAMESPACE } from "./parse-xml";
import { resolveStyle, type SvgStyle } from "./resolve-styles";
import { multiply, parseTransform } from "./svg-matrix";
import { getViewport } from "./svg-viewport";

type ElementImporter = (
  session: ImportSession,
  element: Element,
  scope: ImportScope
) => void;

// Tag -> importer. `null` marks definitions that render nothing on their own
// and need no report; tags missing here are reported as unsupported.
const ELEMENT_IMPORTERS: Record<string, ElementImporter | null> = {
  a: (session, element, scope) => importGroup(session, element, scope),
  circle: importShape,
  clipPath: null,
  defs: null,
  desc: null,
  ellipse: importShape,
  filter: null,
  g: (session, element, scope) => importGroup(session, element, scope),
  image: importImage,
  line: importShape,
  linearGradient: null,
  marker: null,
  mask: null,
  metadata: null,
  path: importShape,
  pattern: null,
  polygon: importShape,
  polyline: importShape,
  radialGradient: null,
  rect: importShape,
  // Stylesheets are reported once per sheet by the root import.
  style: null,
  svg: (session, element, scope) => importNestedSvg(session, element, scope),
  symbol: null,
  text: importText,
  title: null,
  use: (session, element, scope) => importUse(session, element, scope),
};

// Effects the schema cannot hold yet. Content imports without them.
const UNSUPPORTED_REFERENCES = [
  ["clipPath", "clipPath"],
  ["mask", "mask"],
  ["filter", "filter"],
] as const;
const MARKER_ATTRIBUTES = ["marker-start", "marker-mid", "marker-end"];

export const importChildren = (
  session: ImportSession,
  parent: Element,
  scope: ImportScope
) => {
  for (const child of getChildElements(parent)) {
    if (!child.namespaceURI || child.namespaceURI === SVG_NAMESPACE) {
      importElement(session, child, scope);
    }
  }
};

// `useStyle` is the style of a `<use>` expanding this element: its opacity
// and display apply on top of the element's own.
export const importElement = (
  session: ImportSession,
  element: Element,
  parentScope: ImportScope,
  useStyle?: SvgStyle
) => {
  const importer = ELEMENT_IMPORTERS[element.localName];

  if (importer === undefined) {
    session.report.count({
      element: element.localName,
      kind: "unsupported-element",
      path: parentScope.path,
    });
    return;
  }

  if (importer === null || !session.spendElement()) {
    return;
  }

  const style = applyUseStyle(
    resolveStyle(element, parentScope.style),
    useStyle
  );

  for (const [key, name] of UNSUPPORTED_REFERENCES) {
    if (style[key]) {
      session.report.count({
        element: name,
        kind: "unsupported-element",
        path: parentScope.path,
      });
    }
  }

  if (MARKER_ATTRIBUTES.some((name) => element.hasAttribute(name))) {
    session.report.count({
      element: "marker",
      kind: "unsupported-element",
      path: parentScope.path,
    });
  }

  if (style.mixBlendMode !== "normal") {
    session.report.count({
      element: "mix-blend-mode",
      kind: "unsupported-element",
      path: parentScope.path,
    });
  }

  importer(session, element, {
    ...parentScope,
    matrix: multiply(
      parentScope.matrix,
      parseTransform(element.getAttribute("transform"))
    ),
    style,
  });
};

// Groups keep their name and opacity; their transform is baked into the
// children so group transforms stay identity. Empty groups are pruned later.
export const importGroup = (
  session: ImportSession,
  element: Element,
  scope: ImportScope
) => {
  const group = {
    id: createId(),
    name: getElementName(element) ?? "Group",
    opacity: scope.style.opacity,
    parentId: scope.parentId,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    type: "group",
    visible: !isHidden(scope.style),
  };

  session.addNode(group);
  importChildren(session, element, {
    ...scope,
    parentId: group.id,
    path: `${scope.path}/${describeElement(element)}`,
  });
};

const importNestedSvg = (
  session: ImportSession,
  element: Element,
  scope: ImportScope
) => {
  const viewport = getViewport(element, scope.viewport);

  importGroup(session, element, {
    ...scope,
    matrix: multiply(scope.matrix, viewport.matrix),
    viewport: viewport.userSize,
  });
};
