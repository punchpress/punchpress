---
summary: PunchPress docs map for product contracts, internals, reference lookups, operations runbooks, and architecture decisions.
read_when:
  - joining PunchPress development
  - choosing which docs to read before changing editor behavior
  - changing product behavior, editor systems, document schema, operations, or architecture decisions
---

# PunchPress Docs

For the packages and the rules lint enforces, start with
[ARCHITECTURE.md](../ARCHITECTURE.md). `bun run docs:list` prints every page with
when to read it.

| Task                                   | Read                                                                             |
| -------------------------------------- | -------------------------------------------------------------------------------- |
| Change the saved document format       | [Punch format](reference/punch-format.md)                                        |
| Write or run tests                     | [Testing](operations/testing.md)                                                 |
| Hunt for bugs in stateful behavior     | [Editor fuzzing](operations/editor-fuzzing.md)                                   |
| Measure performance                    | [Performance](operations/performance.md)                                         |
| Change UI primitives or styling tokens | [Design guidelines](../.design/guidelines.md)                                    |
| Ship a release                         | [Version bumps](operations/version-bumps.md), [Releases](operations/releases.md) |
| Question something that looks odd      | [Decisions](decisions/README.md)                                                 |
| Add, move, or retire docs              | [Docs policy](docs-policy.md)                                                    |

| Folder                     | Holds                                                       |
| -------------------------- | ----------------------------------------------------------- |
| [product/](product/)       | How each feature behaves for users                          |
| [internals/](internals/)   | Ownership and hot-path rules that are hard to see in code   |
| [reference/](reference/)   | File formats, shortcuts, embedding, import and export rules |
| [operations/](operations/) | Testing, performance, and release runbooks                  |
| [decisions/](decisions/)   | Accepted tradeoffs and rejected alternatives                |
