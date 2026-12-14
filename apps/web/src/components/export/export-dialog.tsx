import { useState } from "react";
import { Section } from "@/components/panels/properties/field-primitives";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogPopup,
  DialogTitle,
  DialogHeader,
  DialogFooter,
} from "@/components/ui/dialog";
import { useShowToast } from "@/components/ui/toast";
import {
  defaultSettings,
  originalRow,
  validDpi,
  dimensionLabel,
  formatBytes,
  type ExportRow,
  type ExportJob,
  type ExportSettings,
} from "@/platform/export-plan";
import {
  savePreparedFiles,
  useExportFiles,
  type ExportFiles,
} from "@/platform/use-export-files";
import { useExportSources } from "@/platform/use-export-sources";
import { AdvancedSettings, ExportFileSettings } from "./export-file-settings";
import { ExportPreview } from "./export-preview";
import { ExportSizeField } from "./export-size-field";

const FileList = ({
  jobs,
  files,
  preview,
  active,
}: ExportFiles & {
  preview: (item: ExportJob) => void;
  active?: ExportJob;
}) => (
  <Section title="Filenames">
    {jobs?.map((job, index) => (
      <button
        key={job.fileName}
        type="button"
        title={job.fileName + " · " + dimensionLabel(job)}
        aria-pressed={job === active}
        onClick={() => preview(job)}
        className="hover:bg-muted flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-sm text-start leading-4 aria-pressed:font-medium"
      >
        <span className="truncate">{job.fileName}</span>
        <span className="text-muted-foreground shrink-0 tabular-nums">
          {files ? formatBytes(files[index].blob.size) : "…"}
        </span>
      </button>
    ))}
  </Section>
);

export const ExportDialog = ({
  ids,
  onClose,
}: {
  ids: string[];
  onClose: () => void;
}) => {
  const showToast = useShowToast();
  const sources = useExportSources(ids);
  const [settings, setSettings] = useState(defaultSettings);
  const [rows, setRows] = useState<ExportRow[]>([originalRow]);
  const [focus, setFocus] = useState(originalRow.id);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");
  const update = (patch: Partial<ExportSettings>) => {
    setSettings({ ...settings, ...patch });
    setFailure("");
  };
  const result = useExportFiles(sources, settings, rows);
  const { jobs, files, size, issue } = result;
  const raster = settings.format !== "svg";
  const row = (raster && rows.find((item) => item.id === focus)) || rows[0];
  const active = jobs?.find(
    (job) => job.source === sources.active && (!raster || job.rowId === row.id)
  );
  const count = raster ? rows.length : 1;
  const total = count * sources.targets.length;
  const warning =
    issue ||
    (raster && !validDpi(settings.dpi)
      ? "Enter a resolution from 1 to 65,535 DPI."
      : size && !jobs
        ? "Use whole pixel sizes from 1 to 16,384 or a valid percentage."
        : failure);
  const title = sources.batch
    ? "Export frames"
    : sources.key === "selection"
      ? "Export selection"
      : "Export frame";
  const sizeSummary = sources.batch
    ? sources.targets.length +
      " " +
      (sources.targets.length === 1 ? "frame" : "frames") +
      " × " +
      count +
      (count === 1 ? " size" : " sizes")
    : count > 1
      ? count + " sizes"
      : jobs?.[0]
        ? dimensionLabel(jobs[0])
        : "";
  const save = async () => {
    if (!files || saving) return;
    setSaving(true);
    setFailure("");
    try {
      const message = await savePreparedFiles(files, settings.format);
      if (message) {
        showToast({ message, type: "success" });
        onClose();
      }
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : "Could not save the export."
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog
      open
      modal
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogPopup
        bottomStickOnMobile={false}
        viewportClassName="grid-rows-[1fr_auto_1fr]"
        showCloseButton={!saving}
        className="h-[min(760px,calc(100dvh-2rem))] max-w-[776px] overflow-hidden sm:h-[min(560px,calc(100dvh-2rem))]"
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div
          inert={saving}
          className="grid min-h-0 min-w-0 flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-(--dialog-pad) sm:grid-cols-[minmax(0,1fr)_314px] sm:grid-rows-[minmax(0,1fr)] sm:content-stretch sm:overflow-hidden"
        >
          <ExportPreview
            sources={sources}
            result={result}
            format={settings.format}
            count={count}
            activeJob={active}
          />
          <div
            data-multiple={total > 1}
            className="min-h-0 min-w-0 text-(length:--field-text) [--field-gap:var(--field-px)] [--field-label-width:76px] [--section-py:10px] [--sidebar-foreground:var(--foreground)] data-[multiple=true]:[--section-py:5px] sm:overflow-y-auto sm:overscroll-contain"
          >
            <ExportFileSettings
              settings={settings}
              update={update}
              sources={sources}
              choose={(key) => {
                if (key !== sources.key) {
                  sources.setKey(key);
                  setFailure("");
                }
              }}
            />
            {raster && size && (
              <ExportSizeField
                source={sources.active.size ?? size}
                active={row}
                setFocus={setFocus}
                rows={rows}
                change={(value) => {
                  setRows(value);
                  setFailure("");
                }}
              />
            )}
            {total > 1 && (
              <FileList
                {...result}
                active={active}
                preview={(job) => {
                  sources.setFocus(job.source);
                  if (raster) setFocus(job.rowId);
                }}
              />
            )}
            {raster && (
              <AdvancedSettings
                settings={settings}
                update={update}
                size={active}
              />
            )}
          </div>
        </div>
        <DialogFooter className="shrink-0 flex-row items-center">
          <div className="me-auto min-w-0 tabular-nums" aria-live="polite">
            {warning ? (
              <p
                role="alert"
                className="text-destructive-foreground max-h-12 overflow-y-auto wrap-anywhere"
              >
                {warning}
              </p>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2">
                <span className="font-medium">{sizeSummary}</span>
                <span className="text-muted-foreground hidden sm:inline">
                  ·
                </span>
                <span className="text-muted-foreground">
                  {files
                    ? formatBytes(
                        files.reduce((n, file) => n + file.blob.size, 0)
                      ) + " estimated"
                    : "Preparing…"}
                </span>
              </div>
            )}
          </div>
          <Button variant="ghost" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!files || saving} onClick={save}>
            {saving
              ? "Exporting…"
              : total > 1
                ? "Export " + total + " files"
                : "Export " + settings.format.toUpperCase()}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
};
