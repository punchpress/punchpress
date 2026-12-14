import { defineRule } from "@oxlint/plugins";
import {
  isTestFile,
  isWebComponentFile,
  toRepoRelativePath,
} from "../paths.ts";

const isEngineSpecifier = (value: string): boolean =>
  value === "@punchpress/engine" || value.startsWith("@punchpress/engine/");

const getEngineSource = (source: any): string | null => {
  if (
    source?.type === "Literal" &&
    typeof source.value === "string" &&
    isEngineSpecifier(source.value)
  ) {
    return source.value;
  }

  return null;
};

const isTypeOnlyImport = (node: any): boolean => {
  if (node.importKind === "type") {
    return true;
  }

  const specifiers: any[] = Array.isArray(node.specifiers)
    ? node.specifiers
    : [];

  return (
    specifiers.length > 0 &&
    specifiers.every(
      (specifier) =>
        specifier.type === "ImportSpecifier" && specifier.importKind === "type"
    )
  );
};

const isTypeOnlyNamedExport = (node: any): boolean => {
  if (node.exportKind === "type") {
    return true;
  }

  const specifiers: any[] = Array.isArray(node.specifiers)
    ? node.specifiers
    : [];

  return (
    specifiers.length > 0 &&
    specifiers.every((specifier) => specifier.exportKind === "type")
  );
};

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isWebComponentFile(repoPath) || isTestFile(repoPath)) {
      return {};
    }

    const reportRuntimeSource = (source: any, specifier: string) => {
      context.report({
        message: `UI components must not import runtime values from "${specifier}". Use \`import type\` or route runtime behavior through Editor methods / apps/web/src/editor-react.`,
        node: source,
      });
    };

    return {
      ExportAllDeclaration(node: any) {
        const specifier = getEngineSource(node.source);
        if (specifier && node.exportKind !== "type") {
          reportRuntimeSource(node.source, specifier);
        }
      },
      ExportNamedDeclaration(node: any) {
        const specifier = getEngineSource(node.source);
        if (specifier && !isTypeOnlyNamedExport(node)) {
          reportRuntimeSource(node.source, specifier);
        }
      },
      ImportDeclaration(node: any) {
        const specifier = getEngineSource(node.source);
        if (specifier && !isTypeOnlyImport(node)) {
          reportRuntimeSource(node.source, specifier);
        }
      },
      ImportExpression(node: any) {
        const specifier = getEngineSource(node.source);
        if (specifier) {
          reportRuntimeSource(node.source, specifier);
        }
      },
    };
  },
});
