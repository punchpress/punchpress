import { definePlugin } from "@oxlint/plugins";
import noComments from "./rules/no-comments.ts";
import noCrossDomainInternals from "./rules/no-cross-domain-internals.ts";
import noCrossProcessImports from "./rules/no-cross-process-imports.ts";
import noEngineFrameGeometry from "./rules/no-engine-frame-geometry.ts";
import noEngineRuntimeInComponents from "./rules/no-engine-runtime-in-components.ts";
import noPaperInComponents from "./rules/no-paper-in-components.ts";
import noReactInEngine from "./rules/no-react-in-engine.ts";
import noUseEffectInComponents from "./rules/no-use-effect-in-components.ts";
import requireE2EDomainTag from "./rules/require-e2e-domain-tag.ts";
import requireSuppressionReason from "./rules/require-suppression-reason.ts";

export default definePlugin({
  meta: { name: "punchpress" },
  rules: {
    "no-comments": noComments,
    "no-cross-domain-internals": noCrossDomainInternals,
    "no-cross-process-imports": noCrossProcessImports,
    "no-engine-frame-geometry": noEngineFrameGeometry,
    "no-engine-runtime-in-components": noEngineRuntimeInComponents,
    "no-paper-in-components": noPaperInComponents,
    "no-react-in-engine": noReactInEngine,
    "no-use-effect-in-components": noUseEffectInComponents,
    "require-e2e-domain-tag": requireE2EDomainTag,
    "require-suppression-reason": requireSuppressionReason,
  },
});
