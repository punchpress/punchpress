export interface TomlLine {
  // Key path of a `[table]` or `[[array]]` header; null for other lines.
  header: string[] | null;
  // True when the line starts inside a multiline string.
  inString: boolean;
  text: string;
}

// A line-level view of TOML, enough to find table headers without mistaking
// a `[section]` line inside a `"""` string for one. The caller re-parses
// every edit, so an exotic file that fools this scanner is refused, not
// corrupted.
export const scanTomlLines = (text: string): TomlLine[] => {
  let openDelimiter: string | null = null;

  return text.split("\n").map((line) => {
    const inString = openDelimiter !== null;
    const header = inString ? null : parseHeader(line);

    if (!inString && COMMENT_LINE.test(line)) {
      return { header, inString, text: line };
    }

    for (const delimiter of line.match(/"""|'''/g) ?? []) {
      if (openDelimiter === null) {
        openDelimiter = delimiter;
      } else if (openDelimiter === delimiter) {
        openDelimiter = null;
      }
    }

    return { header, inString, text: line };
  });
};

export const sameKeyPath = (a: readonly string[], b: readonly string[]) => {
  return a.length === b.length && a.every((key, index) => key === b[index]);
};

export const startsWithKeyPath = (
  keys: readonly string[],
  prefix: readonly string[]
) => {
  return sameKeyPath(keys.slice(0, prefix.length), prefix);
};

// Splits `key = value` lines; returns the unquoted key, or null.
export const assignedKey = (line: TomlLine) => {
  if (line.inString || line.header) {
    return null;
  }

  const match = ASSIGNMENT.exec(line.text);

  return match ? unquote(match[1] ?? "") : null;
};

export const COMMENT_LINE = /^\s*#/;
const ASSIGNMENT = /^\s*("[^"]*"|'[^']*'|[A-Za-z0-9_-]+)\s*=/;
const QUOTED = /^(["']).*\1$/;
const HEADER = /^\s*\[(\[?)([^[\]]*)\](\]?)\s*(?:#.*)?\r?$/;

const parseHeader = (line: string) => {
  const match = HEADER.exec(line);

  if (!match || match[1] !== match[3]) {
    return null;
  }

  const keys = (match[2] ?? "").match(/"[^"]*"|'[^']*'|[^.]+/g) ?? [];

  return keys.map((key) => unquote(key.trim()));
};

const unquote = (key: string) => {
  return QUOTED.test(key) ? key.slice(1, -1) : key;
};
