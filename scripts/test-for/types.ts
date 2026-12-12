export const E2E_DOMAIN_TAGS = [
  "@text",
  "@vector",
  "@raster",
  "@selection",
  "@appearance",
  "@layers",
  "@workspace",
  "@comments",
  "@sync",
  "@embed",
] as const;

export const E2E_SMOKE_TAG = "@smoke" as const;

export type E2EDomainTag = (typeof E2E_DOMAIN_TAGS)[number];
export type E2ETag = E2EDomainTag | typeof E2E_SMOKE_TAG;

export interface ImportReference {
  isStar: boolean;
  specifier: string;
  symbols: string[];
  target: string | null;
}

export interface ScannedFile {
  exports: string[];
  imports: ImportReference[];
  isTest: boolean;
  path: string;
  reExports: ImportReference[];
}

export interface ModuleGraph {
  files: Map<string, ScannedFile>;
  importers: Map<
    string,
    Array<{ isStar: boolean; source: string; symbols: string[] }>
  >;
  rootDir: string;
  testFiles: string[];
}

export interface TestTargetResult {
  commands: {
    e2e: string | null;
    unit: string | null;
  };
  e2eSpecs: string[];
  e2eTags: E2ETag[];
  inputs: string[];
  unitTests: string[];
}
