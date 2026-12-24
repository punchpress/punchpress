import { defineRule } from "@oxlint/plugins";
import {
  isTestFile,
  isWebComponentFile,
  toRepoRelativePath,
} from "../paths.ts";

const unwrapCallee = (callee: any): any =>
  callee?.type === "ChainExpression" ? callee.expression : callee;

const forbiddenHooks = new Set(["useEffect", "useLayoutEffect"]);

const getEffectHookName = (callee: any): string | null => {
  const target = unwrapCallee(callee);
  const identifier =
    target?.type === "MemberExpression" && !target.computed
      ? target.property
      : target;
  return identifier?.type === "Identifier" &&
    forbiddenHooks.has(identifier.name)
    ? identifier.name
    : null;
};

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isWebComponentFile(repoPath) || isTestFile(repoPath)) {
      return {};
    }

    return {
      CallExpression(node: any) {
        const hookName = getEffectHookName(node.callee);
        if (hookName) {
          context.report({
            message: `UI components must not call ${hookName}. Use a named hook from apps/web/src/editor-react/ or apps/web/src/platform/, or add one there.`,
            node: node.callee,
          });
        }
      },
    };
  },
});
