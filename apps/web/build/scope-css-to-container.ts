import type { PluginCreator } from "postcss";

export const PUNCH_PRESS_CONTAINER_SELECTOR = ".pp-container";

const DOCUMENT_ROOT_PATTERN = /^(?::root|:host|html|body)(?![\w-])/;

export const scopeSelector = (selector: string, container: string) => {
  const trimmed = selector.trim();

  if (trimmed.startsWith(container)) {
    return [trimmed];
  }

  if (DOCUMENT_ROOT_PATTERN.test(trimmed)) {
    return [trimmed.replace(DOCUMENT_ROOT_PATTERN, container)];
  }

  if (trimmed === "*") {
    return [container, `${container} *`];
  }

  return [`${container} ${trimmed}`];
};

const isTopLevelStyleRule = (rule) => {
  let parent = rule.parent;

  while (parent) {
    if (parent.type === "rule") {
      return false;
    }

    if (parent.type === "atrule" && parent.name.endsWith("keyframes")) {
      return false;
    }

    parent = parent.parent;
  }

  return true;
};

export const scopeCssToContainer: PluginCreator<{ container?: string }> = (
  options = {}
) => {
  const container = options.container ?? PUNCH_PRESS_CONTAINER_SELECTOR;

  return {
    postcssPlugin: "punchpress-scope-css-to-container",
    Once(root) {
      root.walkRules((rule) => {
        if (!isTopLevelStyleRule(rule)) {
          return;
        }

        rule.selectors = [
          ...new Set(
            rule.selectors.flatMap((selector) =>
              scopeSelector(selector, container)
            )
          ),
        ];
      });
    },
  };
};

scopeCssToContainer.postcss = true;
