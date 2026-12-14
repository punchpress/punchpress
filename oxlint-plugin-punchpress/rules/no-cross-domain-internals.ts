import { posix } from "node:path";
import { defineRule } from "@oxlint/plugins";
import { toRepoRelativePath } from "../paths.ts";

const ENGINE_SRC_PREFIX = "packages/engine/src/";

const ENGINE_DOMAINS = new Set([
  "appearance",
  "collaboration",
  "document",
  "history",
  "nodes",
  "raster",
  "selection",
  "tools",
  "viewport",
]);

const getEngineDomain = (repoPath: string): string | null => {
  if (!repoPath.startsWith(ENGINE_SRC_PREFIX)) {
    return null;
  }

  const engineRelative = repoPath.slice(ENGINE_SRC_PREFIX.length);
  const slashIndex = engineRelative.indexOf("/");
  if (slashIndex === -1) {
    return null;
  }

  const candidate = engineRelative.slice(0, slashIndex);
  return ENGINE_DOMAINS.has(candidate) ? candidate : null;
};

const isDomainBarrelTarget = (rest: readonly string[]): boolean => {
  if (rest.length === 0) {
    return true;
  }

  if (rest.length === 1) {
    return rest[0] === "" || rest[0] === "index" || rest[0] === "index.ts";
  }

  return false;
};

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath) {
      return {};
    }

    const sourceDomain = getEngineDomain(repoPath);
    if (!sourceDomain) {
      return {};
    }

    const sourceDir = posix.dirname(repoPath);

    const checkSource = (source: any) => {
      if (source?.type !== "Literal" || typeof source.value !== "string") {
        return;
      }

      const specifier = source.value;
      if (!specifier.startsWith(".")) {
        return;
      }

      const resolved = posix.normalize(posix.join(sourceDir, specifier));
      if (!resolved.startsWith(ENGINE_SRC_PREFIX)) {
        return;
      }

      const engineRelative = resolved.slice(ENGINE_SRC_PREFIX.length);
      const [targetDomain, ...rest] = engineRelative.split("/");
      if (!targetDomain || !ENGINE_DOMAINS.has(targetDomain)) {
        return;
      }

      if (targetDomain === sourceDomain) {
        return;
      }

      if (isDomainBarrelTarget(rest)) {
        return;
      }

      const barrelPath = `${ENGINE_SRC_PREFIX}${targetDomain}`;
      const suggestedSpecifier = posix.relative(sourceDir, barrelPath);

      context.report({
        message: `Cross-domain import from "${sourceDomain}" into "${targetDomain}" internal module ("${specifier}") is forbidden. Import from "${suggestedSpecifier}" instead.`,
        node: source,
      });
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
      TSImportType(node: any) {
        checkSource(node.source ?? node.argument?.literal);
      },
    };
  },
});
