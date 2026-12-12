import { defineRule } from "@oxlint/plugins";
import { isProductSourceFile, toRepoRelativePath } from "../paths.ts";
import { loadRatchets } from "../ratchets.ts";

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

const commentLineCount = (comment: {
  loc?: { end: { line: number }; start: { line: number } };
  value: string;
}): number => {
  if (comment.loc) {
    return comment.loc.end.line - comment.loc.start.line + 1;
  }
  return comment.value.split("\n").length;
};

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isProductSourceFile(repoPath)) {
      return {};
    }

    const ceiling = loadRatchets().noComments[repoPath] ?? 0;

    return {
      Program() {
        const disallowed: Array<{ comment: any; lines: number }> = [];
        let totalLines = 0;

        for (const comment of context.sourceCode.getAllComments()) {
          if (isAllowedComment(comment)) {
            continue;
          }
          const lines = commentLineCount(comment);
          totalLines += lines;
          disallowed.push({ comment, lines });
        }

        if (totalLines <= ceiling) {
          return;
        }

        let seen = 0;
        for (const item of disallowed) {
          seen += item.lines;
          if (seen > ceiling) {
            context.report({
              message: `Code comments are forbidden in product files (${totalLines} comment line(s), ceiling ${ceiling}). Express intent through clear names, types, and small functions.`,
              node: item.comment,
            });
          }
        }
      },
    };
  },
});
