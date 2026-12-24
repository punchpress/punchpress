import { defineRule } from "@oxlint/plugins";
import {
  isTestFile,
  isWebComponentFile,
  toRepoRelativePath,
} from "../paths.ts";

const unwrapCallee = (callee: any): any =>
  callee?.type === "ChainExpression" ? callee.expression : callee;

const REACT_EFFECTS = new Set(["useEffect", "useLayoutEffect"]);
const CANVAS_COMPONENTS = "apps/web/src/components/canvas/";

const getCalledName = (callee: any): string | null => {
  const target = unwrapCallee(callee);
  const identifier =
    target?.type === "MemberExpression" && !target.computed
      ? target.property
      : target;
  return identifier?.type === "Identifier" ? identifier.name : null;
};

const getProblem = (name: string | null, repoPath: string): string | null => {
  if (name && REACT_EFFECTS.has(name)) {
    return `UI components must not call ${name}. Use a named hook from apps/web/src/editor-react/ or apps/web/src/platform/, or add one there.`;
  }
  if (name === "useCanvasSession" && !repoPath.startsWith(CANVAS_COMPONENTS)) {
    return `useCanvasSession runs any code before paint, so only ${CANVAS_COMPONENTS} may call it, where drawing needs that. Use a more specific hook from apps/web/src/editor-react/ or apps/web/src/platform/, or add one there.`;
  }
  return null;
};

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isWebComponentFile(repoPath) || isTestFile(repoPath)) {
      return {};
    }

    return {
      CallExpression(node: any) {
        const message = getProblem(getCalledName(node.callee), repoPath);
        if (message) {
          context.report({ message, node: node.callee });
        }
      },
    };
  },
});
