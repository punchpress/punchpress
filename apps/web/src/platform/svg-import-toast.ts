import type {
  Editor,
  SvgImportIssue,
  SvgImportResult,
} from "@punchpress/engine";
import { showEditorToast } from "@/components/ui/editor-toasts";

const ISSUE_LABELS: Record<SvgImportIssue["kind"], [string, string]> = {
  approximated: ["approximated detail", "approximated details"],
  "empty-geometry": ["empty shape", "empty shapes"],
  "external-image": ["linked image", "linked images"],
  invalid: ["skipped part", "skipped parts"],
  "missing-font": ["missing font", "missing fonts"],
  "unsupported-element": ["unsupported feature", "unsupported features"],
  "unsupported-image": ["unsupported image", "unsupported images"],
  "unsupported-paint": ["unsupported paint", "unsupported paints"],
};

// One toast per import: success when exact, a warning that counts what was
// skipped or approximated by kind otherwise. Throws when nothing imported so
// the caller's error toast reports why.
export const showSvgImportToast = (
  editor: Editor,
  fileName: string,
  result: SvgImportResult | null
) => {
  if (!result?.rootId) {
    const invalid = result?.issues.find((issue) => issue.kind === "invalid");
    throw new Error(
      invalid?.kind === "invalid"
        ? invalid.message
        : "No importable SVG content found."
    );
  }

  const counts = new Map<SvgImportIssue["kind"], number>();

  for (const issue of result.issues) {
    counts.set(
      issue.kind,
      (counts.get(issue.kind) ?? 0) + ("count" in issue ? issue.count : 1)
    );
  }

  if (counts.size === 0) {
    showEditorToast(editor, {
      message: `Imported ${fileName}`,
      type: "success",
    });
    return;
  }

  const details = [...counts].map(([kind, count]) => {
    const [singular, plural] = ISSUE_LABELS[kind];
    return `${count} ${count === 1 ? singular : plural}`;
  });

  showEditorToast(editor, {
    message: `Imported ${fileName} with ${details.join(", ")}`,
    timeout: 8000,
    type: "warning",
  });
};
