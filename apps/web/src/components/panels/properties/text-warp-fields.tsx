import { getDefaultWarp, PERF_COUNTERS } from "@punchpress/engine";
import { Button } from "@/components/ui/button";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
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
  // Cards title the section "Warp" already, so the kinds sit in one row with
  // no "Type" label and no slots held for future kinds.
  const isCard = useSectionLook() === "card";
  // The warp and its font readiness only; other edits to the node leave
  // these unchanged.
  const { warp, warpAvailable } = useEditorValue((editor) => {
    const textNode = editor.getNode(nodeId);

    return {
      warp: textNode?.warp ?? null,
      warpAvailable: Boolean(
        textNode &&
        editor.getFontAvailability(textNode.font) === "available" &&
        editor.getFontPreviewState(textNode.font) === "ready"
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
        editor.updateSelectedNode({
          warp: getDefaultWarp(nextKind, editor.getNode(nodeId)),
        });

        if (nextKind === "circle") {
          startWarpPathEditing(editor, node.id);
          return;
        }

        if (editor.isPathEditing(node.id)) {
          editor.stopPathEditing();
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
            editor.updateSelectedNode({ warp: getDefaultWarp("none", node) })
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
