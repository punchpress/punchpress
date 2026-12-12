import { defineRule } from "@oxlint/plugins";
import {
  isTestFile,
  isWebComponentFile,
  toRepoRelativePath,
} from "../paths.ts";
import { loadRatchets } from "../ratchets.ts";

const unwrapCallee = (callee: any): any =>
  callee?.type === "ChainExpression" ? callee.expression : callee;

const isUseEffectCall = (callee: any): boolean => {
  const target = unwrapCallee(callee);
  if (!target) {
    return false;
  }
  if (target.type === "Identifier") {
    return target.name === "useEffect";
  }
  return (
    target.type === "MemberExpression" &&
    !target.computed &&
    target.property?.type === "Identifier" &&
    target.property.name === "useEffect"
  );
};

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isWebComponentFile(repoPath) || isTestFile(repoPath)) {
      return {};
    }

    const ceiling = loadRatchets().useEffectInComponents[repoPath] ?? 0;
    const calls: any[] = [];

    return {
      CallExpression(node: any) {
        if (isUseEffectCall(node.callee)) {
          calls.push(node);
        }
      },
      "Program:exit"() {
        if (calls.length <= ceiling) {
          return;
        }
        for (const callNode of calls.slice(ceiling)) {
          context.report({
            message: `UI components must not call useEffect (${calls.length} call(s), ceiling ${ceiling}). Move effects into apps/web/src/editor-react/ or apps/web/src/platform/.`,
            node: callNode.callee,
          });
        }
      },
    };
  },
});
