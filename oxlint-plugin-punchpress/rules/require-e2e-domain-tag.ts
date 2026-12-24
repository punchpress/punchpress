import { defineRule } from "@oxlint/plugins";
import { E2E_DOMAIN_TAGS } from "../../scripts/test-for/types.ts";
import { isBrowserSpec, toRepoRelativePath } from "../paths.ts";

const domainTags = new Set<string>(E2E_DOMAIN_TAGS);

const isDomainTagLiteral = (node: any): boolean =>
  node?.type === "Literal" && domainTags.has(node.value);

const hasDomainTag = (value: any): boolean =>
  value?.type === "ArrayExpression"
    ? value.elements.some(isDomainTagLiteral)
    : isDomainTagLiteral(value);

const isTagKey = (key: any): boolean =>
  key?.name === "tag" || key?.value === "tag";

export default defineRule({
  create(context) {
    const repoPath = toRepoRelativePath(context.filename);
    if (!repoPath || !isBrowserSpec(repoPath)) {
      return {};
    }

    let isTagged = false;

    return {
      "Program:exit"(node: any) {
        if (!isTagged) {
          context.report({
            message: `Browser specs need a domain tag so test:for can find them. Add { tag: ["@..."] } with one of: ${E2E_DOMAIN_TAGS.join(", ")}.`,
            node,
          });
        }
      },
      Property(node: any) {
        if (isTagKey(node.key) && hasDomainTag(node.value)) {
          isTagged = true;
        }
      },
    };
  },
});
