import { ThumbnailImage } from "@/components/panels/layers-panel/layer-thumbnail-frame";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import type { ExportSource, ExportJob } from "@/platform/export-plan";
import type { SaveFormat } from "@/platform/save-file-as";
import type { ExportFiles } from "@/platform/use-export-files";
import { useBlobUrl } from "@/platform/use-export-preview";
import type { ExportSources } from "@/platform/use-export-sources";

const Thumbnail = ({ frame, blob }: { frame: ExportSource; blob?: Blob }) => {
  const url = useBlobUrl(blob);
  return (
    <span className="flex h-8 w-10 shrink-0 items-center justify-center">
      {url ? (
        <img
          alt=""
          src={url}
          className="max-h-full max-w-full rounded-sm object-contain"
        />
      ) : (
        <ThumbnailImage nodeId={frame.ids[0]} part="content" />
      )}
    </span>
  );
};

export const ExportPreview = ({
  sources,
  result,
  format,
  count,
  activeJob,
}: {
  activeJob?: ExportJob;
  sources: ExportSources;
  result: ExportFiles;
  format: SaveFormat;
  count: number;
}) => {
  const { files, image, issue } = result;
  const { active } = sources;
  const file = files?.find(
    (item) => item.source === active && item.rowId === activeJob?.rowId
  );
  const url = useBlobUrl(file?.blob);
  const src = url ?? (active === sources.reference ? image?.url : undefined);
  const size = activeJob ?? active.size ?? image;
  const ratio = size ? size.width / size.height : 1;
  return (
    <div className="flex min-h-0 min-w-0 flex-col gap-3">
      <div className="[container-type:size] relative flex h-[min(26dvh,220px)] min-h-0 items-center justify-center overflow-hidden sm:h-auto sm:flex-1">
        {src ? (
          <img
            alt="Export preview"
            src={src}
            className={cn(
              "absolute top-0 rounded-(--surface-radius)",
              format === "jpg" ? "bg-white" : "export-checkerboard"
            )}
            style={{
              backgroundSize: "16px 16px",
              width: `min(100cqw, ${ratio * 100}cqh)`,
              height: `min(100cqh, ${100 / ratio}cqw)`,
            }}
          />
        ) : (
          <span className="text-muted-foreground p-3">
            {issue ? "Preview unavailable" : "Preparing preview…"}
          </span>
        )}
      </div>
      {sources.batch && (
        <div className="grid max-h-36 shrink-0 gap-0.5 overflow-y-auto overscroll-contain sm:max-h-[36%]">
          {sources.frames.map((frame) => {
            const checked = sources.targets.includes(frame);
            return (
              <div
                key={frame.ids[0]}
                className={cn(
                  "flex min-w-0 items-center gap-2 rounded-(--field-radius) px-2 py-1",
                  checked && active === frame
                    ? "bg-(--pane-selected)"
                    : "hover:bg-muted"
                )}
              >
                <Checkbox
                  aria-label={"Include " + frame.name}
                  checked={checked}
                  onCheckedChange={() => sources.toggle(frame)}
                />
                <button
                  type="button"
                  aria-label={"Preview " + frame.name}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-start"
                  onClick={() => {
                    if (!checked) sources.toggle(frame);
                    sources.setFocus(frame);
                  }}
                >
                  <Thumbnail
                    frame={frame}
                    blob={files?.find((item) => item.source === frame)?.blob}
                  />
                  <span className="truncate">{frame.name}</span>
                  {checked && (
                    <span className="text-muted-foreground ms-auto shrink-0">
                      {count === 1 ? "1 file" : count + " files"}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
