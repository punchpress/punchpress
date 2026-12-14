import type { Editor } from "@punchpress/engine";

interface Matrix2D {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

interface BoundsBox {
  height: number;
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
  width: number;
}

interface HostRect {
  height: number;
  left: number;
  top: number;
  width: number;
}

interface PreviewPath {
  d: string;
  key?: string;
  transform?: string | null;
}

export interface NodePathHostPreview {
  bbox: BoundsBox;
  matrix: Matrix2D;
  nodeId: string;
  paths: PreviewPath[];
  rect: HostRect;
}

type EditorNode = NonNullable<ReturnType<Editor["nodes"]["get"]>>;

const IDENTITY_MATRIX: Matrix2D = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

const multiplyMatrix = (left: Matrix2D, right: Matrix2D): Matrix2D => {
  return {
    a: left.a * right.a + left.c * right.b,
    b: left.b * right.a + left.d * right.b,
    c: left.a * right.c + left.c * right.d,
    d: left.b * right.c + left.d * right.d,
    e: left.a * right.e + left.c * right.f + left.e,
    f: left.b * right.e + left.d * right.f + left.f,
  };
};

const applyMatrixToPoint = (
  matrix: Matrix2D,
  point: { x: number; y: number }
) => {
  return {
    x: matrix.a * point.x + matrix.c * point.y + matrix.e,
    y: matrix.b * point.x + matrix.d * point.y + matrix.f,
  };
};

const getTransformedBounds = (matrix: Matrix2D, bbox: BoundsBox): HostRect => {
  const points = [
    { x: bbox.minX, y: bbox.minY },
    { x: bbox.maxX, y: bbox.minY },
    { x: bbox.maxX, y: bbox.maxY },
    { x: bbox.minX, y: bbox.maxY },
  ].map((point) => applyMatrixToPoint(matrix, point));
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);

  return {
    height: maxY - minY,
    left: minX,
    top: minY,
    width: maxX - minX,
  };
};

const getNodeMatrixBounds = (
  editor: Editor,
  nodeId: string,
  node: EditorNode | null,
  localBounds: BoundsBox | null
) => {
  return (
    localBounds ||
    editor.nodes.getTransformBounds(nodeId) ||
    (node ? editor.nodes.getRenderGeometry(node.id)?.bbox : null) ||
    null
  );
};

const getNodeCanvasMatrix = (
  editor: Editor,
  node: EditorNode,
  localBounds: BoundsBox | null
) => {
  const lineage: Array<{ bounds: BoundsBox | null; node: EditorNode }> = [];
  let currentNode: EditorNode | null = node;
  let currentBounds = localBounds;

  while (currentNode && currentNode.parentId !== "root") {
    lineage.push({
      bounds: getNodeMatrixBounds(
        editor,
        currentNode.id,
        currentNode,
        currentBounds
      ),
      node: currentNode,
    });
    currentNode = currentNode.parentId
      ? editor.nodes.get(currentNode.parentId)
      : null;
    currentBounds = null;
  }

  if (currentNode) {
    lineage.push({
      bounds: getNodeMatrixBounds(
        editor,
        currentNode.id,
        currentNode,
        currentBounds
      ),
      node: currentNode,
    });
  }

  return lineage.reverse().reduce((matrix, entry) => {
    if (!entry.bounds) {
      return matrix;
    }

    return multiplyMatrix(
      matrix,
      editor.nodes.getLocalMatrix(entry.node, entry.bounds)
    );
  }, IDENTITY_MATRIX);
};

export const getNodeHostMatrix = (
  editor: Editor,
  node: EditorNode,
  bbox: BoundsBox | null
): Matrix2D | null => {
  const viewer = editor.viewerRef;

  if (!(viewer && editor.viewport.zoom > 0)) {
    return null;
  }

  const canvasMatrix = getNodeCanvasMatrix(editor, node, bbox);
  const scrollLeft = viewer.getScrollLeft();
  const scrollTop = viewer.getScrollTop();

  return {
    a: canvasMatrix.a * editor.viewport.zoom,
    b: canvasMatrix.b * editor.viewport.zoom,
    c: canvasMatrix.c * editor.viewport.zoom,
    d: canvasMatrix.d * editor.viewport.zoom,
    e: (canvasMatrix.e - scrollLeft) * editor.viewport.zoom,
    f: (canvasMatrix.f - scrollTop) * editor.viewport.zoom,
  };
};

const getRelativeMatrix = (matrix: Matrix2D, rect: HostRect): Matrix2D => {
  return {
    ...matrix,
    e: matrix.e - rect.left,
    f: matrix.f - rect.top,
  };
};

const formatMatrix = (matrix: Matrix2D) => {
  return `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})`;
};

export const getNodePathHostPreview = (
  editor: Editor,
  nodeId: string
): NodePathHostPreview | null => {
  const node = editor.nodes.get(nodeId);

  if (!(node && editor.nodes.isEffectivelyVisible(node.id))) {
    return null;
  }

  const geometry = editor.nodes.getRenderGeometry(node.id);

  if (!(geometry?.paths?.length && geometry.bbox)) {
    return null;
  }

  const matrix = getNodeHostMatrix(editor, node, geometry.bbox);

  if (!matrix) {
    return null;
  }

  const rect = getTransformedBounds(matrix, geometry.bbox);

  return {
    bbox: geometry.bbox,
    matrix: getRelativeMatrix(matrix, rect),
    nodeId,
    paths: geometry.paths,
    rect,
  };
};

export const CanvasNodePathPreview = ({
  className = "",
  preview,
}: {
  className?: string;
  preview: NodePathHostPreview;
}) => {
  return (
    <div
      className={`canvas-hover-preview pointer-events-none absolute ${className}`}
      data-node-id={preview.nodeId}
      data-preview-kind="path"
      style={{
        height: `${Math.max(1, preview.rect.height)}px`,
        left: `${preview.rect.left}px`,
        top: `${preview.rect.top}px`,
        transformOrigin: "center center",
        width: `${Math.max(1, preview.rect.width)}px`,
      }}
    >
      <svg
        aria-hidden="true"
        className="block h-full w-full overflow-visible"
        focusable="false"
        height={Math.max(1, preview.rect.height)}
        viewBox={`0 0 ${Math.max(1, preview.rect.width)} ${Math.max(1, preview.rect.height)}`}
        width={Math.max(1, preview.rect.width)}
      >
        <g transform={formatMatrix(preview.matrix)}>
          {preview.paths.map((path) => {
            return (
              <path
                className="canvas-indicator canvas-preview"
                d={path.d}
                key={path.key || `${path.transform || "preview"}-${path.d}`}
                transform={path.transform || undefined}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
};
