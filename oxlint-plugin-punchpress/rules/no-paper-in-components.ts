import { defineRule } from "@oxlint/plugins";
import {
  isTestFile,
  isWebComponentFile,
  toRepoRelativePath,
} from "../paths.ts";
import { loadRatchets } from "../ratchets.ts";

const isPaperSpecifier = (value: string): boolean =>
  value === "paper" || value.startsWith("paper/");

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isWebComponentFile(repoPath) || isTestFile(repoPath)) {
      return {};
    }

    const ceiling = loadRatchets().paperInComponents[repoPath] ?? 0;
    const sources: any[] = [];

    const collectSource = (source: any) => {
      if (
        source?.type === "Literal" &&
        typeof source.value === "string" &&
        isPaperSpecifier(source.value)
      ) {
        sources.push(source);
      }
    };

    return {
      ExportAllDeclaration(node: any) {
        collectSource(node.source);
      },
      ExportNamedDeclaration(node: any) {
        collectSource(node.source);
      },
      ImportDeclaration(node: any) {
        collectSource(node.source);
      },
      ImportExpression(node: any) {
        collectSource(node.source);
      },
      "Program:exit"() {
        if (sources.length <= ceiling) {
          return;
        }
        for (const source of sources.slice(ceiling)) {
          context.report({
            message: `UI components must not import "paper" (${sources.length} import(s), ceiling ${ceiling}). Move Paper.js geometry and sessions into packages/engine.`,
            node: source,
          });
        }
      },
    };
  },
});
