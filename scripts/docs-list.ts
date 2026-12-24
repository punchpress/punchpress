import { readFileSync } from "node:fs";
import { relative } from "node:path";
import {
  collectMarkdownFiles,
  DOCS_DIR,
  parseFrontmatter,
  ROOT_DIR,
} from "./docs-pages";

for (const filePath of collectMarkdownFiles(DOCS_DIR)) {
  const page = parseFrontmatter(readFileSync(filePath, "utf8"));
  console.log(`${relative(ROOT_DIR, filePath)}: ${page?.summary ?? ""}`);
  console.log(`  Read when: ${page?.readWhen.join("; ") ?? ""}`);
}
