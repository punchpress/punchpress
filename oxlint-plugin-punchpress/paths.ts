const testFilePattern =
  /(?:^|\/)(?:tests|__tests__)\/|(?:\.test|\.spec)\.tsx?$/u;

const productSourcePattern =
  /^(?:packages\/[^/]+\/src\/|apps\/[^/]+\/src\/|apps\/desktop\/src-electron\/).+\.tsx?$/u;

export const normalizePath = (filename: string): string =>
  filename.replaceAll("\\", "/");

export const toRepoRelativePath = (filename: string): string | null => {
  const normalized = normalizePath(filename);
  const match = /(?:^|\/)((?:packages|apps|scripts)\/.+)$/u.exec(normalized);
  return match?.[1] ?? null;
};

export const isTestFile = (repoPath: string): boolean =>
  testFilePattern.test(repoPath);

export const isProductSourceFile = (repoPath: string): boolean =>
  productSourcePattern.test(repoPath) && !isTestFile(repoPath);

const scopedNodeSubdirectories = [
  "packages/engine/src/nodes/fonts/",
  "packages/engine/src/nodes/managers/",
  "packages/engine/src/nodes/placement/",
  "packages/engine/src/nodes/primitives/",
  "packages/engine/src/nodes/render-tree/",
];

export const isEngineFrameGeometryScoped = (repoPath: string): boolean => {
  if (!repoPath.startsWith("packages/engine/src/")) {
    return false;
  }
  if (
    repoPath.startsWith("packages/engine/src/selection/queries/") ||
    repoPath === "packages/engine/src/editor.ts" ||
    repoPath === "packages/engine/src/debug-dump.ts"
  ) {
    return false;
  }
  if (
    repoPath.startsWith("packages/engine/src/nodes/") &&
    !scopedNodeSubdirectories.some((prefix) => repoPath.startsWith(prefix))
  ) {
    return false;
  }
  return true;
};

export const isCoreHeadlessPackage = (repoPath: string): boolean =>
  repoPath.startsWith("packages/engine/src/") ||
  repoPath.startsWith("packages/punch-schema/src/") ||
  repoPath.startsWith("packages/store/src/");

export const isWebComponentFile = (repoPath: string): boolean =>
  repoPath.startsWith("apps/web/src/components/");

export const isBrowserSpec = (repoPath: string): boolean =>
  /^apps\/web\/tests\/e2e(?:-embed)?\/[^/]+\.spec\.ts$/u.test(repoPath);
