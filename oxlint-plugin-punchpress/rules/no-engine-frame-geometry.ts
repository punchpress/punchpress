import { defineRule } from "@oxlint/plugins";
import { isEngineFrameGeometryScoped, toRepoRelativePath } from "../paths.ts";

const forbiddenFrameGetters = new Set([
  "getFrame",
  "getNodeFrame",
  "getNodeRenderFrame",
  "getNodeSelectionFrame",
  "getNodeTransformFrame",
  "getRenderFrame",
  "getSelectionFrame",
  "getSelectionTransformFrame",
  "getTransformFrame",
]);

const message =
  "Frames are overlay output; their bounds are unrotated. Use getWorldBounds / getWorldCorners for what a layer covers, or getRenderBounds / getTransformBounds for its local box.";

const unwrapCallee = (callee: any): any =>
  callee?.type === "ChainExpression" ? callee.expression : callee;

const getCalleeName = (callee: any): string | null => {
  const target = unwrapCallee(callee);
  if (!target) {
    return null;
  }
  if (target.type === "Identifier") {
    return target.name;
  }
  if (
    target.type === "MemberExpression" &&
    !target.computed &&
    target.property?.type === "Identifier"
  ) {
    return target.property.name;
  }
  return null;
};

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isEngineFrameGeometryScoped(repoPath)) {
      return {};
    }

    return {
      CallExpression(node: any) {
        const name = getCalleeName(node.callee);
        if (name && forbiddenFrameGetters.has(name)) {
          context.report({
            message,
            node: node.callee,
          });
        }
      },
    };
  },
});
