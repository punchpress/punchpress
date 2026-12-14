import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Glob } from "bun";

const root = process.cwd();
const policyPath = join(root, "scripts/source-size-policy.json");

interface SourceSizePolicy {
  exclude: string[];
  include: string[];
  lineLimit: number;
}

const policy: SourceSizePolicy = JSON.parse(readFileSync(policyPath, "utf8"));

const countLines = (path: string): number => {
  const source = readFileSync(join(root, path), "utf8");
  if (source === "") {
    return 0;
  }
  const newlines = source.split("\n").length;
  return source.endsWith("\n") ? newlines - 1 : newlines;
};

const scanSources = (): Map<string, number> => {
  const excluded = policy.exclude.map((pattern) => new Glob(pattern));
  const sizes = new Map<string, number>();

  for (const pattern of policy.include) {
    for (const match of new Glob(pattern).scanSync({
      cwd: root,
      onlyFiles: true,
    })) {
      const path = match.split("\\").join("/");
      if (excluded.some((glob) => glob.match(path))) {
        continue;
      }
      sizes.set(path, countLines(path));
    }
  }

  return sizes;
};

const sizes = scanSources();
const { lineLimit } = policy;
const failures: string[] = [];

for (const [path, lines] of sizes) {
  if (lines > lineLimit) {
    failures.push(
      `${path}: ${lines} lines exceeds the ${lineLimit}-line limit. Split the file.`
    );
  }
}

if (failures.length > 0) {
  process.stderr.write(
    `Source size policy violations:\n\n    ${failures.sort().join("\n    ")}\n`
  );
  process.exit(1);
}

process.stdout.write(
  `Source size in policy: ${sizes.size} files scanned against the ${lineLimit}-line limit.\n`
);
