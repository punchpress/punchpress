import { spawnSync } from "node:child_process";

export const verificationRevision = () =>
  spawnSync(
    "git",
    ["describe", "--always", "--exclude=*", "--dirty", "--abbrev=40"],
    {
      encoding: "utf8",
      cwd: import.meta.dir,
    }
  ).stdout?.trim() || "unknown";
