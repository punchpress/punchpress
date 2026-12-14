export function extractReleaseNotes(changelog, requestedVersion) {
  const headingPattern = /^## v(\d+\.\d+\.\d+) - \d{4}-\d{2}-\d{2}$/gm;
  const headings = Array.from(changelog.matchAll(headingPattern));

  if (headings.length === 0) {
    throw new Error("could not find any release headings in CHANGELOG.md");
  }

  const targetIndex = requestedVersion
    ? headings.findIndex((match) => match[1] === requestedVersion)
    : 0;

  if (targetIndex === -1) {
    throw new Error(
      `could not find CHANGELOG.md entry for v${requestedVersion}`
    );
  }

  const start = headings[targetIndex].index + headings[targetIndex][0].length;
  const end =
    targetIndex + 1 < headings.length
      ? headings[targetIndex + 1].index
      : changelog.length;

  const notes = changelog.slice(start, end).trim();
  if (!notes) {
    const targetVersion = requestedVersion ?? headings[targetIndex][1];
    throw new Error(`CHANGELOG.md entry for v${targetVersion} has no body`);
  }

  return notes;
}

export function desktopReleaseNotes(changelog, version) {
  const body = extractReleaseNotes(changelog, version);
  const highlights = [];
  for (const line of body.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("### ")) {
      continue;
    }

    if (line.startsWith("- ")) {
      const text = line.slice(2).trim();
      if (!text) {
        throw new Error("Empty release highlight");
      }
      highlights.push(text);
    } else if (line.startsWith("  ") && highlights.length) {
      highlights[highlights.length - 1] += ` ${line.trim()}`;
    } else {
      throw new Error(`Use plain bullet points for What's new: ${line}`);
    }
  }

  if (!highlights.length) {
    throw new Error(`Missing release highlights for v${version}`);
  }
  return highlights.join("\n");
}
