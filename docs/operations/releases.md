---
summary: Defines the full PunchPress release sequence from version selection through changelog, validation, tags, GitHub Release notes, desktop publish, and updater checks.
read_when:
  - preparing a complete PunchPress release after version scope is known
  - changing release scripts, changelog policy, tags, GitHub Release creation, or desktop publish order
  - validating S3 updater artifacts or a packaged app after publish
---

# Releases

PunchPress releases synchronize package versions, changelog entries, Git tags,
GitHub Releases, and Electron desktop artifacts.

## Release Surfaces

Keep these on the same `X.Y.Z`:

- `CHANGELOG.md` top `vX.Y.Z` heading
- `apps/desktop/package.json`
- `apps/web/package.json`
- Git tag `vX.Y.Z`
- GitHub Release title `vX.Y.Z`
- GitHub Release notes copied from the matching changelog entry
- Desktop **What’s new** and the update feed, both built from that entry’s bullets

Do not maintain a persistent `## Unreleased` section. Update `CHANGELOG.md`
only during release prep.

Tag pushes mark the canonical release commit. They do not publish GitHub Release
notes or desktop artifacts.

## SemVer Policy

- Do not proactively mention version bumps for ordinary compatible changes.
- Always call out backward-incompatible changes and suggest a bump.
- If the user asks for a bump without specifying semver, inspect unreleased
  commits and choose the bump. Ask only when genuinely ambiguous.
- For breaking changes, recommend `minor` while PunchPress is `0.x.y`; recommend
  `major` for `1.x.y+`.

Prefer clean breaks over compatibility layers unless the user asks otherwise.

## Prerequisites

### Automated GitHub Actions release (default)

Configure these 2 shared 1Password Service Account tokens (the same ones used by
Grotto):

- `GH_DEPLOY_AGENT_PRODUCTION_OP_TOKEN` (Repository secret) — loads `op://Development/HugeIcons Pro - Merchbase/credential`
- `GH_RELEASE_AGENT_TOOLING_OP_TOKEN` (`production` Environment secret, locked to `main`) — read-only on the `Tooling` vault (loads Apple signing `.p12`, Apple notarization, and S3 release credentials)
- A self-hosted Apple Silicon macOS runner registered on `punchpress/punchpress` with label `punchpress` (`runs-on: [self-hosted, punchpress]`)
- In `Settings › Actions › General`, set fork pull request workflows to **Require approval for all outside collaborators** so untrusted PRs cannot target the self-hosted runner

### Manual Mac fallback

- Repo `.env` contains `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`,
  `APPLE_TEAM_ID`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`.
- Release Mac has the Apple `Developer ID Application` certificate.
- S3 bucket `punchpress-electron-app-209596837609-us-east-1-an` allows public
  `s3:GetObject` for published updater artifacts.
- Release branch contains only intended release changes.

## Dependency Update Gate

Release dependency changes must stay locked and reviewable:

- Keep direct dependency versions exact.
- Keep `bunfig.toml` frozen by default.
- Use `package.json` `overrides` only for known transitive-risk mitigation or
  toolchain compatibility. Avoid broad overrides that cross incompatible major
  ranges for transitive consumers.
- Before committing any dependency update, refresh `bun.lock`, run
  `bun install --force`, then run `bun run audit`. It wraps
  `bun audit --audit-level=moderate` with the accepted exceptions below.
- If `bun pm scan` is configured, run it too. If no scanner is configured,
  `bun run audit` is the required vulnerability gate.
- Refresh transitive resolutions by regenerating `bun.lock` with the lockfile
  thawed; `minimumReleaseAge` keeps every resolved version at least 3 days old.
  A plain `bun install` keeps stale nested resolutions that the audit flags.
- Re-run the package or release command that motivated the dependency update,
  such as `bun run build:desktop:unsigned`.

### Accepted Overrides and Audit Exceptions

- `tar` is overridden to 8.x. Every 7.x release carries high advisories, and
  `app-builder-lib` and `node-gyp` still ask for `^7`. Their `x`/`c` calls
  work unchanged on 8.x; `bun run build:desktop:unsigned` proves it. Drop the
  override once electron-builder depends on tar 8.
- `bun run audit` ignores four moderate glob/minimatch advisories that reach
  only build and lint tooling, never the shipped app:
  - GHSA-c6wh-w8c3-cv3g, GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4: glob 7 and
    minimatch 9/10 under `app-builder-lib`, which pins `@electron/asar` 3.4.1
    and `@electron/universal` 2.0.3 exactly and asks for `minimatch` `^10`.
    Packaging runs them on our own build output with our own patterns.
  - GHSA-qxr8-q827-836c (plus the minimatch two): glob 13 under the
    `ultracite` lint CLI. Newer ultracite presets need Biome 2.5 and add
    thousands of new lint findings, which is a separate lint upgrade.
    Fixing either needs cross-major overrides of pinned packages. Drop the
    ignores when electron-builder moves to `@electron/asar` 4 and the lint
    stack moves past ultracite 7.2.

## Procedure

1. Bump the version:

```bash
bun run release:bump patch
bun run release:bump minor
bun run release:bump major
bun run release:bump X.Y.Z
```

2. Refresh the lockfile:

```bash
bun install
```

When dependency pins or overrides need to change, temporarily thaw installs,
refresh the lockfile, restore frozen installs, and force-reinstall from the
updated lockfile before validation.

3. Collect changelog context:

```bash
bun run release:collect-changelog-context
```

Use `--since-ref <git-ref>` only when the automatic baseline is wrong.

4. Write the top `CHANGELOG.md` entry under `## vX.Y.Z - YYYY-MM-DD`. Follow
   [Writing What’s new](version-bumps.md#writing-whats-new). Review the desktop
   preview printed by the check below and edit the source until it reads well.
   GitHub keeps the Markdown. The desktop app shows just the bullets.

5. Verify release integrity:

```bash
bun run release:check
```

6. Commit and push to `main` (or merge a release PR):

```bash
git add CHANGELOG.md apps/desktop/package.json apps/web/package.json
git commit -m "release: vX.Y.Z"
git push origin main
```

Merging or pushing a version bump in `apps/desktop/package.json` to `main`
automatically triggers `.github/workflows/release.yml`, which:

- validates `bun run release:check` (also runs on PRs touching version files or `CHANGELOG.md`)
- waits for the `Quality` workflow to pass on the same commit, and stops if it
  failed or was cancelled. Get Quality green, then re-run the failed release.
- builds, signs, notarizes, and uploads the macOS DMG, ZIP, blockmaps, and
  `latest-mac.yml` to S3 on the self-hosted `punchpress` macOS runner
- verifies the built artifacts via `bun run release:check-desktop-artifacts`
- creates the annotated `vX.Y.Z` tag and GitHub Release from `CHANGELOG.md`
  (idempotent if the tag or release already exists)

You can also trigger `.github/workflows/release.yml` manually from the GitHub
Actions tab (`workflow_dispatch`) to publish the current version on `main`.
There is no dry run: a manual run publishes.

7. Manual fallback (only if publishing directly from a release Mac instead of CI):

```bash
git tag -a vX.Y.Z -m "release: vX.Y.Z"
git push origin main --follow-tags
bun install --frozen-lockfile
bun run publish:desktop
bun run release:check-desktop-artifacts
```

8. Validate the published updater feed:

- confirm `latest-mac.yml`, the DMG, ZIP, and blockmap exist in S3 under the
  `mac/` prefix
- install or update from a prior packaged PunchPress build and verify the
  updater downloads the new release

## Fast Failures

| Symptom                 | Check                                                                |
| ----------------------- | -------------------------------------------------------------------- |
| Missing Apple variables | Load repo `.env` before signed build or publish.                     |
| Missing AWS variables   | Load repo `.env` before `bun run publish:desktop`.                   |
| Notarization failed     | Verify app-specific password, Team ID, and active Developer ID cert. |
| S3 `403`                | Verify bucket policy and Electron Builder `acl: null` publishing.    |

Keep release commits narrow: changelog, package versions, lockfile, and required
release workflow docs.
