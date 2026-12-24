import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-use-effect-in-components");

rule.invalid(
  "forbids useEffect in component files",
  'import { useEffect } from "react";\nexport const Panel = () => { useEffect(() => {}, []); return null; };\n',
  { filename: "apps/web/src/components/panels/new-panel.tsx" }
);

rule.invalid(
  "forbids React.useEffect in component files",
  'import * as React from "react";\nexport const Panel = () => { React.useEffect(() => {}, []); return null; };\n',
  { filename: "apps/web/src/components/panels/new-panel.tsx" }
);

rule.valid(
  "allows useEffect in apps/web/src/editor-react",
  'import { useEffect } from "react";\nexport const useBridge = () => { useEffect(() => {}, []); };\n',
  { filename: "apps/web/src/editor-react/use-bridge.ts" }
);

rule.valid(
  "allows useEffect in apps/web/src/platform",
  'import { useEffect } from "react";\nexport const useHost = () => { useEffect(() => {}, []); };\n',
  { filename: "apps/web/src/platform/use-host.ts" }
);

rule.invalid(
  "forbids useLayoutEffect in component files",
  'import { useLayoutEffect } from "react";\nexport const Panel = () => { useLayoutEffect(() => {}); return null; };\n',
  { filename: "apps/web/src/components/canvas/new-overlay.tsx" }
);

rule.invalid(
  "forbids React.useLayoutEffect in component hooks",
  'import * as React from "react";\nexport const usePanel = () => { React.useLayoutEffect(() => {}, []); };\n',
  { filename: "apps/web/src/components/panels/use-panel.ts" }
);

rule.invalid(
  "forbids effects in components/ui",
  'import { useEffect } from "react";\nexport const Field = () => { useEffect(() => {}, []); return null; };\n',
  { filename: "apps/web/src/components/ui/new-field.tsx" }
);

rule.valid(
  "allows useLayoutEffect in apps/web/src/editor-react",
  'import { useLayoutEffect } from "react";\nexport const useBridge = () => { useLayoutEffect(() => {}, []); };\n',
  { filename: "apps/web/src/editor-react/use-bridge.ts" }
);

rule.valid(
  "allows named before-paint hooks in component files",
  'import { useBeforeEveryPaint } from "@/editor-react/use-before-every-paint";\nexport const Panel = () => { useBeforeEveryPaint(() => {}); return null; };\n',
  { filename: "apps/web/src/components/panels/new-panel.tsx" }
);

rule.invalid(
  "forbids useCanvasSession in components outside the canvas folder",
  'import { useCanvasSession } from "@/editor-react/use-canvas-session";\nexport const usePaint = (start) => { useCanvasSession(start); };\n',
  { filename: "apps/web/src/components/panels/use-paint.ts" }
);

rule.valid(
  "allows useCanvasSession in canvas components",
  'import { useCanvasSession } from "@/editor-react/use-canvas-session";\nexport const usePaint = (start) => { useCanvasSession(start); };\n',
  { filename: "apps/web/src/components/canvas/raster/use-paint.ts" }
);
