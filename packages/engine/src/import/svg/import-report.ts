import type { SvgImportIssue } from "./svg-import-types";

type CountedIssue = Extract<SvgImportIssue, { count: number }>;
type CountedIssueInput = CountedIssue extends infer Issue
  ? Issue extends CountedIssue
    ? Omit<Issue, "count">
    : never
  : never;

// Collects the import report in first-seen order. Counted issues fold by
// their fields, so a thousand unsupported filters in one group are one line.
export const createIssueReport = () => {
  const issues: SvgImportIssue[] = [];
  const counted = new Map<string, CountedIssue>();

  return {
    add: (issue: Exclude<SvgImportIssue, CountedIssue>) => {
      issues.push(issue);
    },
    count: (input: CountedIssueInput) => {
      const key = JSON.stringify(input);
      const existing = counted.get(key);

      if (existing) {
        existing.count += 1;
        return;
      }

      const issue = { ...input, count: 1 } as CountedIssue;
      counted.set(key, issue);
      issues.push(issue);
    },
    issues,
  };
};
