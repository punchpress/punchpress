import { describe, expect, test } from "bun:test";
import { desktopReleaseNotes, extractReleaseNotes } from "./release-notes.mjs";

const changelog = `## v1.2.3 - 2026-12-14

- Drag a tab to reorder it.

## v1.2.2 - 2026-12-12

### Added

- Press ⌘E to export
  the selected frame.

### Fixed

- Undo works after you crop a photo.
`;

describe("release notes", () => {
  test("selects the matching release and preserves Markdown for GitHub", () => {
    expect(extractReleaseNotes(changelog)).toBe("- Drag a tab to reorder it.");
    expect(extractReleaseNotes(changelog, "1.2.2")).toStartWith("### Added");
    expect(desktopReleaseNotes(changelog, "1.2.2")).toBe(
      "Press ⌘E to export the selected frame.\nUndo works after you crop a photo."
    );
  });

  test("rejects an absent version or a release without readable notes", () => {
    expect(() => desktopReleaseNotes(changelog, "1.2.4")).toThrow();
    expect(() =>
      desktopReleaseNotes("## v1.0.0 - 2026-12-14\n### Fixed", "1.0.0")
    ).toThrow();
  });
});
