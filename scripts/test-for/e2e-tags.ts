import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Glob } from "bun";
import {
  E2E_DOMAIN_TAGS,
  E2E_SMOKE_TAG,
  type E2EDomainTag,
  type E2ETag,
} from "./types.ts";

const E2E_SPEC_PATTERNS = [
  "apps/web/tests/e2e/*.spec.ts",
  "apps/web/tests/e2e-embed/*.spec.ts",
];

const TAG_ANNOTATION_PATTERN = /tag:\s*(?:\[([^\]]+)\]|["'](@[a-z-]+)["'])/g;
const TAG_LITERAL_PATTERN = /["'](@[a-z-]+)["']/g;

const ALL_VALID_TAGS = new Set<string>([...E2E_DOMAIN_TAGS, E2E_SMOKE_TAG]);

const PATH_TAG_RULES: Array<{ pattern: RegExp; tag: E2ETag }> = [
  {
    pattern:
      /(?:^|\/)(?:packages\/react|examples\/embed-host|e2e-embed)(?:\/|$)/,
    tag: "@embed",
  },
  {
    pattern:
      /(?:^|\/)(?:apps\/sync-server|packages\/sync-core|sync|collaboration)(?:\/|[-.]|$)/,
    tag: "@sync",
  },
  {
    pattern: /(?:^|\/|-)comments?(?:\/|[-.]|$)/,
    tag: "@comments",
  },
  {
    pattern:
      /(?:^|\/|-)(?:text|warp|font|fonts|glyph|character|arch|wave|slant|circle-path|caret)(?:\/|[-.]|$)/,
    tag: "@text",
  },
  {
    pattern:
      /(?:^|\/|-)(?:vector|path|pen|boolean|compound|corner|shape|svg-import|import\/svg|paper)(?:\/|[-.]|$)/,
    tag: "@vector",
  },
  {
    pattern:
      /(?:^|\/|-)(?:raster|brush|eraser|mask|masks|pixel-selection|image|crop|canvas2d)(?:\/|[-.]|$)/,
    tag: "@raster",
  },
  {
    pattern:
      /(?:^|\/|-)(?:appearance|effect|effects|shadow|drop-shadow|gradient|stroke|fill|color-picker|properties)(?:\/|[-.]|$)/,
    tag: "@appearance",
  },
  {
    pattern: /(?:^|\/|-)(?:layers?|layer-panel|layers-panel)(?:\/|[-.]|$)/,
    tag: "@layers",
  },
  {
    pattern:
      /(?:^|\/|-)(?:selection|transform|marquee|snap|snapping|hover|group|groups|align|flip|moveable|resize|rotate|cursor|gesture)(?:\/|[-.]|$)/,
    tag: "@selection",
  },
  {
    pattern:
      /(?:^|\/|-)(?:workspace|document|clipboard|history|undo|redo|viewport|zoom|artboard|export|command-menu|chrome|tab-bar|desktop|src-electron|recent-documents|open-links)(?:\/|[-.]|$)/,
    tag: "@workspace",
  },
];

const SMOKE_TRIGGER_PATHS = new Set([
  "apps/web/src/App.tsx",
  "apps/web/src/components/canvas/canvas.tsx",
  "packages/engine/src/editor.ts",
  "packages/engine/src/index.ts",
  "packages/punch-schema/src/index.ts",
  "packages/store/src/index.ts",
  "packages/store/src/store.ts",
]);

export const extractTagsFromSpecSource = (source: string): E2ETag[] => {
  const tags = new Set<E2ETag>();
  for (const match of source.matchAll(TAG_ANNOTATION_PATTERN)) {
    const arrayBody = match[1];
    const singleTag = match[2];
    if (singleTag && ALL_VALID_TAGS.has(singleTag)) {
      tags.add(singleTag as E2ETag);
    }
    if (arrayBody) {
      for (const literal of arrayBody.matchAll(TAG_LITERAL_PATTERN)) {
        if (ALL_VALID_TAGS.has(literal[1])) {
          tags.add(literal[1] as E2ETag);
        }
      }
    }
  }
  return [...tags].sort();
};

export const scanE2ESpecTags = (rootDir: string): Map<string, E2ETag[]> => {
  const result = new Map<string, E2ETag[]>();
  for (const pattern of E2E_SPEC_PATTERNS) {
    for (const entry of new Glob(pattern).scanSync({
      cwd: rootDir,
      onlyFiles: true,
    })) {
      const normalized = entry.split("\\").join("/");
      const source = readFileSync(resolve(rootDir, normalized), "utf8");
      result.set(normalized, extractTagsFromSpecSource(source));
    }
  }
  return result;
};

export const mapPathsToE2ETags = (
  inputPaths: string[],
  specTags: Map<string, E2ETag[]>
): E2ETag[] => {
  const tags = new Set<E2ETag>();

  for (const filePath of inputPaths) {
    const directSpecTags = specTags.get(filePath);
    if (directSpecTags && directSpecTags.length > 0) {
      for (const tag of directSpecTags) {
        tags.add(tag);
      }
      continue;
    }

    if (SMOKE_TRIGGER_PATHS.has(filePath)) {
      tags.add(E2E_SMOKE_TAG);
      continue;
    }

    const lowerPath = filePath.toLowerCase();
    for (const rule of PATH_TAG_RULES) {
      if (rule.pattern.test(lowerPath)) {
        tags.add(rule.tag);
      }
    }
  }

  return [...tags].sort();
};

export const findMatchingE2ESpecs = (
  tags: E2ETag[],
  specTags: Map<string, E2ETag[]>
): string[] => {
  if (tags.length === 0) {
    return [];
  }
  const tagSet = new Set<E2ETag>(tags);
  const matches: string[] = [];
  for (const [specPath, fileTags] of specTags) {
    if (fileTags.some((tag) => tagSet.has(tag))) {
      matches.push(specPath);
    }
  }
  return matches.sort();
};

export const formatE2ECommand = (tags: E2ETag[]): string | null => {
  if (tags.length === 0) {
    return null;
  }
  if (tags.length === 1 && tags[0] === "@embed") {
    return "bun run test:e2e:embed";
  }
  if (tags.length === 1 && tags[0] === E2E_SMOKE_TAG) {
    return "bun run test:smoke";
  }
  const webTags = tags.filter((tag) => tag !== "@embed");
  if (webTags.length === 0) {
    return "bun run test:e2e:embed";
  }
  if (webTags.length === 1) {
    return `bun run test:e2e -- --grep ${webTags[0]}`;
  }
  return `bun run test:e2e -- --grep "${webTags.join("|")}"`;
};

export const isDomainTag = (tag: string): tag is E2EDomainTag =>
  (E2E_DOMAIN_TAGS as readonly string[]).includes(tag);
