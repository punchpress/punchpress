import { PERF_COUNTERS } from "@punchpress/engine";
import { SettingsIcon } from "@/components/icons/editing";

import { usePerformanceRenderCounter } from "../../../../performance/use-performance-render-counter";
import { AppearancePanel } from "../../../panels/properties/appearance/appearance";
import { BrushFields } from "../../../panels/properties/brush-fields";
import { EffectsPanel } from "../../../panels/properties/effects/effects";
import { MaskFields } from "../../../panels/properties/mask-fields";
import { NodeFields } from "../../../panels/properties/node-fields";
import { PathCornerFields } from "../../../panels/properties/path-corner-fields";
import { PathPointFields } from "../../../panels/properties/path-point-fields";
import { SectionLookProvider } from "../../../panels/properties/section-look";
import { SelectionColorsFields } from "../../../panels/properties/selection-colors-fields";
import { SelectionToolFields } from "../../../panels/properties/selection-tool-fields/selection-tool-fields";
import { TextWarpFields } from "../../../panels/properties/text-warp-fields";
import { usePropertiesPanelLayout } from "../../../panels/properties/use-properties-panel-layout";
import { QuickActionsCard } from "./quick-actions";

// Inspector sections, in reading order:
// what the thing is, how it's painted, the effects on top, then actions.
export const CardProperties = () => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelProperties);
  const layout = usePropertiesPanelLayout();
  const { nodeId, nodeType, pathNodeId } = layout;

  return (
    <div
      className="studio-inspector flex max-h-full min-h-0 flex-col overflow-y-auto"
      data-properties-panel=""
    >
      <h2 className="text-(length:--chrome-text) flex h-(--panel-heading-height) shrink-0 items-center gap-1.5 border-(--pane-divider) border-b px-(--panel-px) font-semibold">
        <SettingsIcon size={14} />
        Properties
      </h2>
      <SectionLookProvider look="card">
        {layout.rasterTool ? <BrushFields /> : null}
        {layout.selectionTool ? (
          <SelectionToolFields tool={layout.selectionTool} />
        ) : null}
        {nodeId ? <NodeFields nodeId={nodeId} nodeType={nodeType} /> : null}
        {nodeId ? <MaskFields nodeId={nodeId} /> : null}
        {pathNodeId && layout.showsPathPointCorner ? (
          <PathPointFields nodeId={pathNodeId} />
        ) : null}
        {pathNodeId && layout.showsPathCorners ? (
          <PathCornerFields nodeId={pathNodeId} />
        ) : null}
        {nodeId && nodeType === "text" ? (
          <TextWarpFields nodeId={nodeId} />
        ) : null}
        {layout.hasAppearance ? <AppearancePanel /> : null}
        {layout.hasSelectionColors ? <SelectionColorsFields /> : null}
        {layout.selectionKind === "none" ? null : <EffectsPanel />}
      </SectionLookProvider>
      <QuickActionsCard />
    </div>
  );
};
