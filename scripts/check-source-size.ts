import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Glob } from "bun";

const root = process.cwd();
const policyPath = join(root, "scripts/source-size-policy.json");

interface NamedException {
  maxLines: number;
  reason: string;
}

interface SourceSizePolicy {
  exclude: string[];
  include: string[];
  legacyCeilings: Record<string, number>;
  lineLimit: number;
  namedExceptions: Record<string, NamedException>;
}

const minimumReasonLength = 20;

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

const fileExists = (path: string): boolean => {
  try {
    readFileSync(join(root, path));
    return true;
  } catch {
    return false;
  }
};

const failures: string[] = [];
const fail = (message: string) => {
  failures.push(message);
};

const sizes = scanSources();
const { legacyCeilings, lineLimit, namedExceptions } = policy;

for (const [path, exception] of Object.entries(namedExceptions)) {
  if (exception.reason.trim().length < minimumReasonLength) {
    fail(
      `${path}: named exception needs a reason of at least ${minimumReasonLength} characters explaining why the file earns ${exception.maxLines} lines.`
    );
  }
  if (path in legacyCeilings) {
    fail(
      `${path}: listed as both a legacy ceiling and a named exception; keep one.`
    );
  }
  if (!fileExists(path)) {
    fail(`${path}: named exception points at a file that no longer exists.`);
  }
}

for (const [path, ceiling] of Object.entries(legacyCeilings)) {
  const lines = sizes.get(path);
  if (lines === undefined) {
    fail(
      `${path}: legacy ceiling of ${ceiling} is stale — the file is gone or no longer in scope. Remove the entry.`
    );
    continue;
  }
  if (lines <= lineLimit) {
    fail(
      `${path}: ${lines} lines is under the ${lineLimit}-line limit. Remove its legacy ceiling of ${ceiling}.`
    );
    continue;
  }
  if (lines > ceiling) {
    fail(
      `${path}: ${lines} lines exceeds its legacy ceiling of ${ceiling}. Split the file; a ceiling only goes down.`
    );
    continue;
  }
  if (lines < ceiling) {
    fail(
      `${path}: ${lines} lines is below its legacy ceiling. Lower its legacy ceiling from ${ceiling} to ${lines}.`
    );
  }
}

for (const [path, lines] of sizes) {
  const exception = namedExceptions[path];
  if (exception) {
    if (lines > exception.maxLines) {
      fail(
        `${path}: ${lines} lines exceeds its named exception of ${exception.maxLines}.`
      );
    }
    continue;
  }
  if (path in legacyCeilings) {
    continue;
  }
  if (lines > lineLimit) {
    fail(
      `${path}: ${lines} lines exceeds the ${lineLimit}-line limit. Split it, or add a named exception with a reason.`
    );
  }
}

if (failures.length > 0) {
  process.stderr.write(
    `Source size policy violations:\n\n    ${failures.sort().join("\n    ")}\n`
  );
  process.exit(1);
}

const legacyCount = Object.keys(legacyCeilings).length;
const exceptionCount = Object.keys(namedExceptions).length;
process.stdout.write(
  `Source size in policy: ${sizes.size} files scanned against the ${lineLimit}-line limit, ${legacyCount} legacy ceilings, ${exceptionCount} named exceptions.\n`
);
