---
summary: Routes maintainer workflows for local development, testing, performance profiling, desktop releases, and version bumps.
read_when:
  - running or debugging local web or desktop development loops
  - deciding which test or benchmark suite to run
  - bumping versions, updating the changelog, or shipping a desktop release
---

# Operations

Operations docs are maintainer runbooks. Keep commands synchronized with
`package.json` and release scripts.

| Workflow                                                              | Doc                                         |
| --------------------------------------------------------------------- | ------------------------------------------- |
| Local setup, common commands, and development loops                   | [Development](development.md)               |
| Editor-contract, Playwright, render, desktop, and performance testing | [Testing](testing.md)                       |
| Seeded editor and browser campaigns, coverage and failure replay      | [Editor fuzzing](editor-fuzzing.md)         |
| On-demand native stress recordings and cross-tool evidence            | [Recorded scenarios](recorded-scenarios.md) |
| Performance benchmarks, traces, and slow-frame diagnosis              | [Performance](performance.md)               |
| Version, changelog, tags, GitHub releases, and publish order          | [Releases](releases.md)                     |
| Electron signing, notarization, S3 publishing, and updater checks     | [Desktop releases](desktop-releases.md)     |
| AI-assisted version bump workflow                                     | [Version bumps](version-bumps.md)           |
| Documentation rules and `docs:check` contract                         | [Docs policy](../docs-policy.md)            |
