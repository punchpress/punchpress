# PunchPress

PunchPress is a design editor for print-on-demand artwork. Text, warps, shapes,
vector paths, images and brush work stay editable on one infinite canvas, and
designs export as print-ready SVG and PNG.

It is for people who sell print-on-demand products and want to move faster than
a manual design tool allows without ending up with a flat picture they can't
edit. AI agents such as Claude Code, Codex and Cursor can connect to the app
over MCP and work on the same open document you do.

PunchPress ships as a Mac app that updates itself. The same editor runs in a
browser and can be embedded in another React app.

## Run it

You need [Bun](https://bun.sh) at the version in `package.json` (`packageManager`)
and a Hugeicons Pro license key, because the icons come from a private registry.

```bash
cp .env.example .env
```

Set `HUGEICONS_LICENSE_KEY` in `.env`. The other keys are only for releases and
asset search.

```bash
bun install --frozen-lockfile
```

Then run `bun run dev` for the web app or `bun run dev:desktop` for the Mac app.
`bun run verify` runs every fast check.

## Where to go next

- [ARCHITECTURE.md](ARCHITECTURE.md): the packages, who may import whom, and the
  rules lint enforces.
- [docs/](docs/README.md): how each feature behaves, file formats, testing and
  releases.
- [AGENTS.md](AGENTS.md): how to work in this repo, for people and agents.
- [CHANGELOG.md](CHANGELOG.md): what changed in each release.
