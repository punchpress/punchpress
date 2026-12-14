---
summary: Defines the AI-specific PunchPress version bump contract: semver inference, changelog judgment, deterministic scripts, and handoff to the full release runbook.
read_when:
  - the user asks to do a version bump
  - changing bump scripts, changelog-context extraction, package-version synchronization, or AI release-note guidance
  - deciding what judgment an agent owns before following the full release sequence
---

# Version Bumps

Use this workflow when the user says `do a version bump`.

Version bumps split deterministic scripts from AI judgment:

- scripts perform version math, metadata updates, release-note extraction, and
  validation
- the agent curates user-facing changelog notes from commit context

## Scripts

| Task                                     | Command                                                           |
| ---------------------------------------- | ----------------------------------------------------------------- |
| Bump version                             | `bun run release:bump <patch\|minor\|major\|X.Y.Z>`               |
| Collect commit context                   | `bun run release:collect-changelog-context`                       |
| Collect context from a specific baseline | `bun run release:collect-changelog-context --since-ref <git-ref>` |
| Limit collected commits                  | `bun run release:collect-changelog-context --max-commits <N>`     |
| Extract release notes                    | `bun run release:notes -- --version X.Y.Z`                        |
| Validate release metadata                | `bun run release:check`                                           |
| Build unsigned desktop package           | `bun run build:desktop:unsigned`                                  |
| Check desktop artifacts                  | `bun run release:check-desktop-artifacts`                         |

## Agent Judgment

If the user did not specify a bump, inspect unreleased commits and choose
`patch`, `minor`, `major`, or an explicit version. Ask only when the correct
bump is genuinely ambiguous.

## Writing What's new

Write the release once in `CHANGELOG.md`. The same words appear in the update
dialog, the installed app and the GitHub Release. Treat the commit list as
a starting point. Check the diff or try the feature so you can name the
gesture, the tool and what happens on screen.

- Lead with the change someone opening the app will care about most. Put any
  breaking change first and tell people what they need to do.
- Aim for one to five short bullets. One fix can be the whole release. Group
  related changes, cut internal work and leave out generic claims about speed
  or reliability.
- Write like you’re telling a designer what changed. Use the labels they’ll
  see. Give them a way to try a new feature or recognize a bug they hit.
- Use plain `- ` bullets without inline formatting. Indent wrapped lines by two
  spaces. Optional `### Added`, `### Changed` and `### Fixed` headings appear
  on GitHub only. Each bullet should make sense on its own.

Examples of the level of detail to aim for

- Click the zoom percentage to open Navigator. Drag it to zoom without
  opening the panel.
- Resizing an image no longer crops it when you let go of the mouse.
- A blue dot on the PunchPress logo means an update is ready. Click the
  logo to see what changed or restart when you’re ready.

Read the **What’s new** preview from `bun run release:check` aloud. If a line
sounds like a commit title or could describe any release, rewrite it or cut
it. Check the version, shortcuts and claims against the actual build before
approving the release. Keep the dated entries and omit `Unreleased`.

## AI Procedure

1. Infer the bump type.
2. Run `bun run release:bump <patch|minor|major|X.Y.Z>`.
3. Run `bun install`.
4. Run `bun run release:collect-changelog-context`.
   Use `--since-ref <git-ref>` when the automatic baseline is wrong.
   Use `--max-commits <N>` when the range is too broad for a useful changelog
   pass.
5. Write the `CHANGELOG.md` top entry as `## vX.Y.Z - YYYY-MM-DD`.
6. Hand off to [Releases](releases.md) for validation, commit, tag, GitHub
   Release, desktop publish, and updater validation.

At minimum, validation begins with:

```bash
bun run release:check
bun run build:desktop:unsigned
bun run release:check-desktop-artifacts
```

See [Releases](releases.md) for the full release sequence.

If the release requires dependency changes, follow the dependency update gate in
[Releases](releases.md): keep exact pins, refresh `bun.lock` deliberately,
force-reinstall from the updated lockfile, and run `bun run audit` before
packaging.

## Editing Rules

- Keep web and desktop package versions synchronized.
- Keep the changelog top release equal to package versions.
- Stage only explicit release files.
- Use `release: vX.Y.Z` as the release commit message.
