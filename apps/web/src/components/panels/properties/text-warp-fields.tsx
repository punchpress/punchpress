import { Button } from "@/components/ui/button";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { FieldRow, Section } from "./field-primitives";
import { useSectionLook } from "./section-look";
import {
  startWarpPathEditing,
  TextWarpKindFields,
} from "./text-warp-kind-fields";
import { warpIcons } from "./warp-icons";

export const TextWarpFields = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const isCard = useSectionLook() === "card";
  const { warp, warpAvailable } = useEditorValue((editor) => {
    const rawNode = editor.nodes.get(nodeId);
    const textNode = rawNode?.type === "text" ? rawNode : null;

    return {
      warp: textNode?.warp ?? null,
      warpAvailable: Boolean(
        textNode &&
        editor.nodes.fonts.getAvailability(textNode.font) === "available" &&
        editor.nodes.fonts.getPreviewState(textNode.font) === "ready"
      ),
    };
  });

  if (!warp) {
    return null;
  }

  const node = { id: nodeId, warp };
  const kindPicker = (
    <IconSegmentedControl
      className={isCard ? "grid-cols-4" : "grid-cols-3"}
      disabled={!warpAvailable}
      onValueChange={(values) => {
        const nextKind = values[0] ?? "none";
        editor.nodes.updateSelected({
          warp: editor.nodes.getDefaultWarp(nextKind, editor.nodes.get(nodeId)),
        });

        if (nextKind === "circle") {
          startWarpPathEditing(editor, node.id);
          return;
        }

        if (editor.tools.pathEditing.isActive(node.id)) {
          editor.tools.pathEditing.stop();
        }
      }}
      value={node.warp.kind === "none" ? [] : [node.warp.kind]}
      variant="unframed"
    >
      {(["arch", "wave", "circle", "slant"] as const).map((kind) => {
        const { icon: Icon, label } = warpIcons[kind];

        return (
          <IconSegmentedControlItem
            aria-label={label}
            key={kind}
            size="field"
            title={label}
            value={kind}
          >
            <Icon />
          </IconSegmentedControlItem>
        );
      })}
      {isCard ? null : <WarpOptionPlaceholder />}
      {isCard ? null : <WarpOptionPlaceholder />}
    </IconSegmentedControl>
  );

  return (
    <Section title="Warp">
      {warpAvailable ? null : (
        <output className="text-muted-foreground block text-xs">
          The saved font must be loaded to preview or edit warp controls.
        </output>
      )}
      {isCard ? kindPicker : <FieldRow label="Type">{kindPicker}</FieldRow>}

      {node.warp.kind !== "none" ? (
        <TextWarpKindFields disabled={!warpAvailable} node={node} />
      ) : null}

      {node.warp.kind !== "none" ? (
        <Button
          className="w-full"
          onClick={() =>
            editor.nodes.updateSelected({
              warp: editor.nodes.getDefaultWarp("none", node),
            })
          }
          size="field"
          type="button"
          variant="outline"
        >
          Clear warp
        </Button>
      ) : null}
    </Section>
  );
};

const WarpOptionPlaceholder = () => {
  return (
    <span
      aria-hidden="true"
      className="flex h-(--field-segment-height) items-center justify-center"
    >
      <span className="bg-muted-foreground/10 size-2.5 rounded-full" />
    </span>
  );
};
