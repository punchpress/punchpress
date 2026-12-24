import { defineRule } from "@oxlint/plugins";
import { isProductSourceFile, toRepoRelativePath } from "../paths.ts";

const isAllowedComment = (comment: {
  type: string;
  value: string;
}): boolean => {
  if (comment.type === "Shebang" || comment.type === "Hashbang") {
    return true;
  }
  const value = comment.value;
  if (comment.type === "Line" && /^\/\s*<reference\b/u.test(value)) {
    return true;
  }
  if (comment.type === "Line" && /^ WARNING: \S/u.test(value)) {
    return true;
  }
  if (/^\s*oxlint-disable(?:-next-line|-line)?\b[\s\S]*--\s*\S/u.test(value)) {
    return true;
  }
  if (/^\s*oxlint-enable\b/u.test(value)) {
    return true;
  }
  if (/^\s*@ts-expect-error\s+(?:--\s*)?\S/u.test(value)) {
    return true;
  }
  return false;
};

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isProductSourceFile(repoPath)) {
      return {};
    }

    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (isAllowedComment(comment)) {
            continue;
          }
          context.report({
            message:
              "Code comments are forbidden in product files. Express intent through clear names, types, and small functions. For a trap the code cannot show, use one `// WARNING:` line.",
            node: comment,
          });
        }
      },
    };
  },
});
