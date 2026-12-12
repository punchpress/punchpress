import { defineRule } from "@oxlint/plugins";
import { isCoreHeadlessPackage, toRepoRelativePath } from "../paths.ts";

const isReactSpecifier = (value: string): boolean =>
  value === "react" ||
  value === "react-dom" ||
  value.startsWith("react/") ||
  value.startsWith("react-dom/");

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isCoreHeadlessPackage(repoPath)) {
      return {};
    }

    const checkSource = (source: any) => {
      if (
        source?.type === "Literal" &&
        typeof source.value === "string" &&
        isReactSpecifier(source.value)
      ) {
        context.report({
          message: `Headless package (${repoPath}) must not import "${source.value}". Keep React inside apps/web.`,
          node: source,
        });
      }
    };

    return {
      ExportAllDeclaration(node: any) {
        checkSource(node.source);
      },
      ExportNamedDeclaration(node: any) {
        checkSource(node.source);
      },
      ImportDeclaration(node: any) {
        checkSource(node.source);
      },
      ImportExpression(node: any) {
        checkSource(node.source);
      },
    };
  },
});
