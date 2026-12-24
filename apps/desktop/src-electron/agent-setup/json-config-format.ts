import {
  applyEdits,
  type FormattingOptions,
  findNodeAtLocation,
  format,
  modify,
  type Node,
  type ParseError,
  parse,
  parseTree,
  printParseErrorCode,
} from "jsonc-parser";
import {
  type ConfigFormat,
  detectEol,
  type EntryChange,
  isPlainObject,
} from "./config-format.js";

export const jsonConfigFormat = ({
  jsonc,
}: {
  jsonc: boolean;
}): ConfigFormat => ({
  parse: (text, path) => {
    if (text.trim() === "") {
      return { ok: true, value: {} };
    }

    const errors: ParseError[] = [];
    const value = parse(text, errors, {
      allowTrailingComma: jsonc,
      disallowComments: !jsonc,
    });
    const [error] = errors;

    if (error) {
      return {
        message: `${printParseErrorCode(error.error)} on line ${lineAt(text, error.offset)}.`,
        ok: false,
      };
    }

    if (!isPlainObject(value)) {
      return { message: "The file is not a JSON object.", ok: false };
    }

    const duplicate = duplicateKeyOnPath(text, path);

    if (duplicate) {
      return { message: `"${duplicate}" appears twice.`, ok: false };
    }

    return { ok: true, value };
  },
  write: (text, path, change) => {
    return { ok: true, value: applyChange(text, path, change) };
  },
});

const applyChange = (
  text: string,
  path: readonly string[],
  change: EntryChange
) => {
  const options = formattingOptions(text);

  if (change.kind === "remove") {
    return removeAt(text, path);
  }

  if (change.kind === "put") {
    return setAt(text, path, change.entry, options);
  }

  return Object.entries(change.fields).reduce(
    (next, [key, value]) =>
      value === undefined
        ? removeAt(next, [...path, key])
        : setAt(next, [...path, key], value, options),
    text
  );
};

const setAt = (
  text: string,
  path: readonly string[],
  value: unknown,
  options: FormattingOptions
) => {
  const edits = modify(text, [...path], value, {});
  const [edit] = edits;
  const next = applyEdits(text, edits);

  if (!edit) {
    return next;
  }

  const emptyAncestor = emptyAncestorOnPath(text, path);
  const range = emptyAncestor
    ? {
        length: emptyAncestor.length + edit.content.length - edit.length,
        offset: emptyAncestor.offset,
      }
    : { length: edit.content.length, offset: edit.offset };

  return applyEdits(next, format(next, range, options));
};

const removeAt = (text: string, path: readonly string[]) => {
  const next = applyEdits(text, modify(text, [...path], undefined, {}));
  const tree = parseTree(next);
  const parent = tree && findNodeAtLocation(tree, [...path.slice(0, -1)]);

  if (
    !parent ||
    parent.type !== "object" ||
    (parent.children?.length ?? 0) > 0 ||
    next.slice(parent.offset + 1, parent.offset + parent.length - 1).trim() !==
      ""
  ) {
    return next;
  }

  return `${next.slice(0, parent.offset)}{}${next.slice(parent.offset + parent.length)}`;
};

const emptyAncestorOnPath = (text: string, path: readonly string[]) => {
  const root = parseTree(text);

  if (!root) {
    return null;
  }

  for (let depth = path.length - 1; depth >= 0; depth -= 1) {
    const node = findNodeAtLocation(root, [...path.slice(0, depth)]);

    if (node) {
      return node.type === "object" && (node.children?.length ?? 0) === 0
        ? node
        : null;
    }
  }

  return null;
};

// WARNING: jsonc-parser reads the last duplicate key but edits the first. Without this check an edit to a duplicated key has no effect (2026-12).
const duplicateKeyOnPath = (text: string, path: readonly string[]) => {
  let node: Node | undefined = parseTree(text);

  for (const key of path) {
    const keys = (node?.children ?? []).map(
      (property) => property.children?.[0]?.value
    );

    if (keys.filter((candidate) => candidate === key).length > 1) {
      return key;
    }

    node = node && findNodeAtLocation(node, [key]);
  }

  return null;
};

const FIRST_INDENT = /^([ \t]+)\S/m;

const formattingOptions = (text: string): FormattingOptions => {
  const indent = FIRST_INDENT.exec(text)?.[1];

  if (indent?.startsWith("\t")) {
    return { eol: detectEol(text), insertSpaces: false, tabSize: 1 };
  }

  return {
    eol: detectEol(text),
    insertSpaces: true,
    tabSize: indent?.length ?? 2,
  };
};

const lineAt = (text: string, offset: number) =>
  text.slice(0, offset).split("\n").length;
