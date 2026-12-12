import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-use-effect-in-components");

rule.invalid(
  "forbids useEffect in an unlisted component file",
  'import { useEffect } from "react";\nexport const Panel = () => { useEffect(() => {}, []); return null; };\n',
  { filename: "apps/web/src/components/panels/new-panel.tsx" }
);

rule.invalid(
  "forbids React.useEffect in an unlisted component file",
  'import * as React from "react";\nexport const Panel = () => { React.useEffect(() => {}, []); return null; };\n',
  { filename: "apps/web/src/components/panels/new-panel.tsx" }
);

rule.valid(
  "allows useEffect up to the ratcheted ceiling for an existing file",
  'import { useEffect } from "react";\nexport const Panel = () => { useEffect(() => {}, []); return null; };\n',
  {
    filename: "apps/web/src/components/panels/legacy-panel.tsx",
    ratchets: {
      useEffectInComponents: {
        "apps/web/src/components/panels/legacy-panel.tsx": 1,
      },
    },
  }
);

rule.invalid(
  "forbids adding another useEffect beyond the ratcheted ceiling",
  'import { useEffect } from "react";\nexport const Panel = () => { useEffect(() => {}, []); useEffect(() => {}, []); return null; };\n',
  {
    filename: "apps/web/src/components/panels/legacy-panel.tsx",
    ratchets: {
      useEffectInComponents: {
        "apps/web/src/components/panels/legacy-panel.tsx": 1,
      },
    },
  }
);

rule.valid(
  "allows useEffect in apps/web/src/editor-react and platform",
  'import { useEffect } from "react";\nexport const useBridge = () => { useEffect(() => {}, []); };\n',
  { filename: "apps/web/src/editor-react/use-bridge.ts" }
);

rule.valid(
  "allows useEffect in apps/web/src/platform",
  'import { useEffect } from "react";\nexport const useHost = () => { useEffect(() => {}, []); };\n',
  { filename: "apps/web/src/platform/use-host.ts" }
);
