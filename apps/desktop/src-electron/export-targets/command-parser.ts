const DIR_PLACEHOLDER = "{dir}";

export interface ParsedExportCommand {
  args: string[];
  executable: string;
}

export const splitCommandArgv = (command: string): string[] => {
  const tokens: string[] = [];
  let current = "";
  let inToken = false;
  let quote: "'" | '"' | null = null;
  let escaping = false;

  for (let index = 0; index < command.length; index += 1) {
    const char = command[index];

    if (escaping) {
      current += char;
      inToken = true;
      escaping = false;
      continue;
    }

    if (quote === "'") {
      if (char === "'") {
        quote = null;
      } else {
        current += char;
      }
      inToken = true;
      continue;
    }

    if (quote === '"') {
      if (char === '"') {
        quote = null;
      } else if (char === "\\") {
        const nextChar = command[index + 1];
        if (nextChar === '"' || nextChar === "\\" || nextChar === "$") {
          escaping = true;
        } else {
          current += char;
        }
      } else {
        current += char;
      }
      inToken = true;
      continue;
    }

    if (char === "\\") {
      escaping = true;
      inToken = true;
      continue;
    }

    if (char === "'" || char === '"') {
      quote = char;
      inToken = true;
      continue;
    }

    if (/\s/.test(char)) {
      if (inToken) {
        tokens.push(current);
        current = "";
        inToken = false;
      }
      continue;
    }

    current += char;
    inToken = true;
  }

  if (quote !== null) {
    throw new Error("Command has an unclosed quote.");
  }

  if (escaping) {
    current += "\\";
  }

  if (inToken) {
    tokens.push(current);
  }

  return tokens;
};

export const buildExportCommandInvocation = (
  command: string,
  bundleDir: string
): ParsedExportCommand => {
  const tokens = splitCommandArgv(command.trim());

  if (tokens.length === 0 || tokens[0].trim().length === 0) {
    throw new Error("Export target command is empty.");
  }

  const [executable, ...rawArgs] = tokens;
  let substituted = false;

  const args = rawArgs.map((arg) => {
    if (!arg.includes(DIR_PLACEHOLDER)) {
      return arg;
    }

    substituted = true;
    return arg.replaceAll(DIR_PLACEHOLDER, bundleDir);
  });

  if (!substituted) {
    args.push(bundleDir);
  }

  return { args, executable };
};
