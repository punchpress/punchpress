import { defineRule } from "@oxlint/plugins";
import {
  isTestFile,
  isWebComponentFile,
  toRepoRelativePath,
} from "../paths.ts";

const isPaperSpecifier = (value: string): boolean =>
  value === "paper" || value.startsWith("paper/");

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isWebComponentFile(repoPath) || isTestFile(repoPath)) {
      return {};
    }

    const reportPaperSource = (source: any) => {
      if (
        source?.type === "Literal" &&
        typeof source.value === "string" &&
        isPaperSpecifier(source.value)
      ) {
        context.report({
          message:
            'UI components must not import "paper". Move Paper.js geometry and sessions into packages/engine.',
          node: source,
        });
      }
    };

    return {
      ExportAllDeclaration(node: any) {
        reportPaperSource(node.source);
      },
      ExportNamedDeclaration(node: any) {
        reportPaperSource(node.source);
      },
      ImportDeclaration(node: any) {
        reportPaperSource(node.source);
      },
      ImportExpression(node: any) {
        reportPaperSource(node.source);
      },
    };
  },
});
