import {
  CloseIcon,
  LinkIcon,
  SettingsIcon,
  UnlinkIcon,
} from "@/components/icons/editing";
import { LockIcon, HiddenIcon, VisibleIcon } from "@/components/icons/layers";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverArrow,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { cn } from "@/lib/utils";
import { LayerPercentage } from "./layer-percentage";
import { DisabledCross, ThumbnailImage } from "./layer-thumbnail-frame";

interface Props {
  nodeId: string;
  label: string;
  selected: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const AlphaLockIndicator = ({ nodeId }: { nodeId: string }) => {
  const editor = useEditor();
  return (
    <button
      type="button"
      className="text-foreground/75 hover:text-foreground flex max-w-full items-center gap-1 text-(length:--chrome-text-sm) leading-4"
      aria-label="Unlock transparent pixels"
      title="Alpha locked · Click to unlock transparent pixels (/)"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => editor.nodes.toggleAlphaLock([nodeId])}
    >
      <LockIcon className="size-3 shrink-0" strokeWidth={1.8} />
      <span className="truncate @max-[47px]/name:sr-only">
        Alpha<span className="@max-[84px]/name:sr-only"> locked</span>
      </span>
    </button>
  );
};

export const LayerInspector = ({
  nodeId,
  label,
  selected,
  open,
  onOpenChange,
}: Props) => (
  <Popover open={open} onOpenChange={onOpenChange}>
    <PopoverTrigger
      aria-label="Layer controls"
      aria-description={label}
      title="Layer controls"
      className={cn(
        "text-muted-foreground hover:bg-foreground/5 ms-1 inline-flex size-(--field-icon-button) shrink-0 items-center justify-center rounded-(--chrome-radius) focus-visible:opacity-100",
        open && "bg-info/10 text-info-foreground",
        !selected && "opacity-0 group-hover/layer-row:opacity-100"
      )}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <SettingsIcon size={15} strokeWidth={1.7} />
    </PopoverTrigger>
    {open && (
      <PopoverContent
        side="right"
        sideOffset={46}
        className="flex w-[264px] flex-col gap-2.5 p-3"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <PopoverArrow className="bg-popover size-2.5 rotate-45 data-[side=left]:-right-1.5 data-[side=left]:border-t data-[side=left]:border-r data-[side=right]:-left-1.5 data-[side=right]:border-b data-[side=right]:border-l" />
        <div className="flex items-center justify-between gap-2">
          <PopoverTitle className="text-foreground truncate text-(length:--chrome-text) normal-case">
            <span className="sr-only">Layer controls for </span>
            {label}
          </PopoverTitle>
          <Button
            size="icon-field"
            variant="ghost"
            aria-label="Close layer controls"
            onClick={() => onOpenChange(false)}
          >
            <CloseIcon />
          </Button>
        </div>
        <InspectorFields nodeId={nodeId} />
      </PopoverContent>
    )}
  </Popover>
);

type Part = "content" | "mask" | "vectorMask";

const InspectorFields = ({ nodeId }: { nodeId: string }) => {
  const editor = useEditor();
  const node = useEditorValue((e) => e.nodes.get(nodeId));
  const state = useEditorValue((e) => e.appearance.masks.getLayerState(nodeId));
  if (!node || !state) return null;
  const part = state.editPart ?? "content";
  const raster = "mask" in node ? node.mask : null;
  const vector = "vectorMask" in node ? node.vectorMask : null;
  const mask = part === "vectorMask" ? vector : raster;
  const target = (key: Part, name: string, disabled = false) => (
    <button
      type="button"
      aria-pressed={part === key}
      className={cn(
        "bg-foreground/5 hover:bg-foreground/10 aria-pressed:bg-info/5 aria-pressed:text-info-foreground aria-pressed:ring-info flex min-w-0 flex-1 items-center justify-center gap-2 rounded-(--surface-radius) py-1.5 text-(length:--chrome-text) font-medium aria-pressed:ring-2",
        raster && vector && "flex-col"
      )}
      onClick={() => editor.appearance.masks.edit(key, nodeId)}
    >
      <span className="bg-background ring-foreground/10 relative inline-flex h-(--layer-preview-height) w-(--layer-preview-width) shrink-0 overflow-hidden rounded-(--chrome-radius) ring-1">
        <ThumbnailImage nodeId={nodeId} part={key} />
        {disabled && <DisabledCross />}
      </span>
      {name}
    </button>
  );
  const setMask = (patch: { enabled?: boolean; density?: number }) =>
    part === "vectorMask"
      ? editor.appearance.masks.setVector(patch, nodeId)
      : editor.appearance.masks.set(patch, nodeId);
  const maskTarget = (
    key: "mask" | "vectorMask",
    name: string,
    settings: { enabled: boolean; linked: boolean }
  ) => {
    const Link = settings.linked ? LinkIcon : UnlinkIcon;
    const noun = key === "mask" ? "layer mask" : "vector mask";
    const action = settings.linked ? "Unlink" : "Link";
    return (
      <>
        <Button
          size="icon-field"
          variant="ghost"
          className="text-muted-foreground"
          title={`${action} ${noun}`}
          aria-label={`${action} ${noun}`}
          data-mask-link={key}
          aria-pressed={settings.linked}
          onClick={() => {
            const patch = { linked: !settings.linked };
            if (key === "mask") editor.appearance.masks.set(patch, nodeId);
            else editor.appearance.masks.setVector(patch, nodeId);
          }}
        >
          <Link className="-rotate-45" />
        </Button>
        {target(key, name, !settings.enabled)}
      </>
    );
  };
  const contentName = node.type === "image" ? "Pixels" : "Content";
  return (
    <>
      {(raster || vector) && (
        <div className="flex items-center gap-1">
          {target("content", contentName)}
          {raster && maskTarget("mask", "Mask", raster)}
          {vector && maskTarget("vectorMask", "Vector", vector)}
        </div>
      )}
      {part !== "content" && mask ? (
        <>
          <LayerPercentage
            label="Density"
            ariaLabel="Layer mask density"
            value={mask.density}
            onChange={(density) => setMask({ density })}
          />
          <div className="flex gap-1.5 border-t pt-2">
            <Button
              variant="secondary"
              size="field"
              className="h-7 flex-1"
              onClick={() => setMask({ enabled: !mask.enabled })}
            >
              {mask.enabled ? <VisibleIcon /> : <HiddenIcon />}
              {mask.enabled ? "Disable mask" : "Enable mask"}
            </Button>
            <Button
              variant="secondary"
              size="field"
              className="h-7 flex-1"
              onClick={() => {
                if (part === "vectorMask")
                  editor.appearance.masks.setVector(
                    { invert: !vector?.invert },
                    nodeId
                  );
                else editor.appearance.masks.invert(nodeId);
              }}
            >
              Invert
            </Button>
          </div>
        </>
      ) : (
        <>
          <LayerPercentage
            label="Opacity"
            ariaLabel="Layer opacity"
            value={node.opacity ?? 1}
            onChange={(value) =>
              editor.selection.setProperty("opacity", value, [nodeId])
            }
          />
          {node.type === "image" && (
            <Button
              variant="secondary"
              size="field"
              className="aria-pressed:bg-info/10 aria-pressed:text-info-foreground h-7 justify-start"
              aria-pressed={!!node.alphaLocked}
              title="Lock transparent pixels (/)"
              onClick={() => editor.nodes.toggleAlphaLock([nodeId])}
            >
              <LockIcon />
              Alpha lock
              <kbd aria-hidden="true" className="ms-auto">
                /
              </kbd>
            </Button>
          )}
        </>
      )}
    </>
  );
};
