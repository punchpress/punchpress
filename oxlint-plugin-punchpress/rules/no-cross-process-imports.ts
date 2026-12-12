import { posix } from "node:path";
import { defineRule } from "@oxlint/plugins";
import { toRepoRelativePath } from "../paths.ts";

const isReactSpecifier = (value: string): boolean =>
  value === "react" ||
  value === "react-dom" ||
  value.startsWith("react/") ||
  value.startsWith("react-dom/");

const isAllowedIpcContract = (resolvedPath: string): boolean =>
  /^apps\/desktop\/(?:src-electron\/)?ipc-contract(?:\/|\.|$)/u.test(
    resolvedPath
  );

const resolveRelative = (
  repoPath: string,
  specifier: string
): string | null => {
  if (!specifier.startsWith(".")) {
    return null;
  }
  return posix.normalize(posix.join(posix.dirname(repoPath), specifier));
};

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath) {
      return {};
    }

    const inWeb = repoPath.startsWith("apps/web/src/");
    const inDesktopMain = repoPath.startsWith("apps/desktop/src-electron/");
    if (!inWeb && !inDesktopMain) {
      return {};
    }

    const checkSource = (source: any) => {
      if (source?.type !== "Literal" || typeof source.value !== "string") {
        return;
      }
      const specifier = source.value;
      const resolved = resolveRelative(repoPath, specifier);

      if (inWeb) {
        const targetsDesktop =
          (resolved !== null && resolved.startsWith("apps/desktop/")) ||
          specifier.includes("apps/desktop") ||
          specifier.includes("src-electron");
        const allowedIpc =
          (resolved !== null && isAllowedIpcContract(resolved)) ||
          /(?:^|\/)ipc-contract(?:\/|\.|$)/u.test(specifier);
        if (targetsDesktop && !allowedIpc) {
          context.report({
            message: `Web renderer code must not import from apps/desktop ("${specifier}"). Use the typed IPC contract boundary instead.`,
            node: source,
          });
        }
        return;
      }

      if (isReactSpecifier(specifier)) {
        context.report({
          message: `Electron main/preload code must not import "${specifier}".`,
          node: source,
        });
        return;
      }

      const targetsWeb =
        (resolved !== null && resolved.startsWith("apps/web/src/")) ||
        specifier === "@punchpress/web" ||
        specifier.startsWith("@punchpress/web/") ||
        specifier.includes("apps/web/src");
      if (targetsWeb) {
        context.report({
          message: `Electron main/preload code must not import from apps/web/src ("${specifier}").`,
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
