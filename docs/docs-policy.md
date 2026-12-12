---
summary: Sets the PunchPress documentation contract: doc categories, frontmatter requirements, brevity rules, and `docs:check` enforcement.
read_when:
  - adding, moving, consolidating, or retiring a Markdown file under docs
  - deciding whether content belongs in product, internals, reference, operations, or decisions
---

# Docs Policy

PunchPress docs exist for knowledge that is hard to recover from code search:
product contracts, ownership boundaries, precedence rules, durable decisions,
file formats, operational workflows, and invariants. Never create a page that
merely mirrors a directory listing or repeats [ARCHITECTURE.md](../ARCHITECTURE.md).

## Surfaces

| Section       | Owns                                                                          | Do not include                                    |
| ------------- | ----------------------------------------------------------------------------- | ------------------------------------------------- |
| `product/`    | User-facing behavior and feature contracts (one authoritative doc per topic). | Source tours, test names, implementation history. |
| `internals/`  | Non-obvious system boundaries, data flow, hot-path invariants.                | User-facing copy, line-by-line file inventories.  |
| `reference/`  | Exact formats, APIs, precedence, command maps, shortcuts.                     | Broad product narrative.                          |
| `operations/` | Maintainer workflows: dev, testing, performance, releases.                    | Product specs or implementation rationale.        |
| `decisions/`  | Accepted architecture tradeoffs and rejected alternatives.                    | Temporary plans or migration checklists.          |

## Frontmatter & Mechanical Checks

Every Markdown file under `docs/` must declare valid YAML frontmatter with a
non-empty `summary` string and a non-empty `read_when` list of concrete triggers:

```yaml
---
summary: One specific sentence naming what this page owns.
read_when:
  - changing the behavior, workflow, or boundary this page owns
  - debugging a failure that depends on the page's contract
---
```

Run `bun run docs:check` and `bun run docs:list` after any documentation edit.
`docs:check` mechanically enforces:

1. Valid `summary` and `read_when` YAML frontmatter on every file under `docs/`.
2. Every relative Markdown link in `README.md`, `ARCHITECTURE.md`, `AGENTS.md`,
   and `docs/**/*.md` resolves to an existing file on disk.
3. Zero stray `.punch` or dead `plans/` links in docs.

## Brevity Rules

- Maintain one authoritative page per topic; consolidate overlapping stubs
  instead of multiplying tiny files.
- Prefer tables for precedence, ownership, and command maps, and bullets for
  invariants and intentionally missing behavior.
- Use present tense and cut filler prose. Do not list individual test files or
  source inventories unless the layout itself is the contract.
