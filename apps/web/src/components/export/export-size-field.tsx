import {
  LinkIcon,
  UnlinkIcon,
  PlusIcon,
  MinusIcon,
} from "@/components/icons/editing";
import {
  FieldPair,
  FieldRow,
  Section,
} from "@/components/panels/properties/field-primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import {
  type ExportRow,
  dimensionLabel,
  draftFor,
} from "@/platform/export-plan";
import {
  editDimension,
  exportDimensions,
  outputSize,
  switchUnits,
  toggleProportions,
  type Axis,
  type Size,
  type SizeDraft,
} from "@/platform/export-size";
import { ExportChoice } from "./export-choice";
import { ExportPresets } from "./export-presets";

interface Props {
  source: Size;
  rows: ExportRow[];
  active: ExportRow;
  setFocus: (id: number) => void;
  change: (rows: ExportRow[]) => void;
}
interface RowProps {
  source: Size;
  draft: SizeDraft;
  index: number;
  change: (draft: SizeDraft) => void;
}
const DimensionFields = ({ source, draft, index, change }: RowProps) => {
  const label = draft.linked ? "Unlock aspect ratio" : "Lock aspect ratio";
  const number = index === 0 ? "" : " " + (index + 1);
  const input = (axis: Axis) => (
    <FieldRow label={axis === "width" ? "W" : "H"}>
      <Input
        size="field"
        name={axis}
        aria-label={(axis === "width" ? "Width" : "Height") + number}
        inputMode={draft.unit === "px" ? "numeric" : "decimal"}
        autoComplete="off"
        value={draft[axis]}
        onFocus={(event) => event.target.select()}
        onChange={(event) =>
          change(editDimension(source, draft, axis, event.target.value))
        }
      />
    </FieldRow>
  );
  return (
    <FieldPair
      label={"Export dimensions" + number}
      action={
        <Toggle
          aria-label={label + number}
          title={label}
          size="icon-field"
          pressed={draft.linked}
          onPressedChange={() => change(toggleProportions(source, draft))}
        >
          {draft.linked ? <LinkIcon /> : <UnlinkIcon />}
        </Toggle>
      }
    >
      {input("width")}
      {input("height")}
    </FieldPair>
  );
};

export const ExportSizeField = ({
  source,
  rows,
  change,
  active,
  setFocus,
}: Props) => {
  const draft = draftFor(active, source);
  const multi = rows.length > 1;
  const update = (row: ExportRow, patch: Partial<ExportRow>) =>
    change(rows.map((item) => (item === row ? { ...row, ...patch } : item)));
  const add = () => {
    const id = Math.max(...rows.map((row) => row.id)) + 1;
    const sizes = rows.map((row) => outputSize(source, draftFor(row, source)));
    let scale = 50;
    while (
      sizes.some(
        (size) =>
          size?.width === Math.max(1, Math.round((source.width * scale) / 100))
      ) &&
      scale > 1
    )
      scale /= 2;
    const next: SizeDraft = {
      width: String(scale),
      height: String(scale),
      unit: "%",
      linked: true,
      last: "width",
    };
    const unit = draft.unit;
    const value = switchUnits(source, next, unit);
    const items = rows.map((row) =>
      multi || row.suffix ? row : { ...row, suffix: "-1" }
    );
    change([
      ...items,
      {
        id,
        draft: unit === "px" ? { ...value, scale } : value,
        suffix: "-" + id,
      },
    ]);
    setFocus(id);
  };
  const choose = (next?: SizeDraft) => {
    const unit = next?.unit ?? "px";
    change(
      rows.map((row) => {
        if (row === active) return { ...row, draft: next };
        const previous = draftFor(row, source);
        if (previous.unit === unit) return row;
        return { ...row, draft: switchUnits(source, previous, unit) };
      })
    );
  };
  const invalid = rows.some(
    (row) => !outputSize(source, draftFor(row, source))
  );
  const fields = (row: ExportRow, index: number) => (
    <DimensionFields
      source={source}
      draft={draftFor(row, source)}
      index={index}
      change={(value) => update(row, { draft: value })}
    />
  );
  return (
    <Section
      title={multi ? "Image sizes" : "Image size"}
      actions={<ExportPresets source={source} draft={draft} change={choose} />}
    >
      {!multi && (
        <FieldRow label="Original">
          <span className="flex h-(--field-height) items-center px-(--field-px) tabular-nums">
            {dimensionLabel(exportDimensions(source))}
          </span>
        </FieldRow>
      )}
      <ExportChoice
        label="Units"
        value={draft.unit}
        disabled={invalid}
        options={[
          { label: "Pixels", value: "px" },
          { label: "Percent", value: "%" },
        ]}
        change={(unit) =>
          change(
            rows.map((row) => ({
              ...row,
              draft: switchUnits(source, draftFor(row, source), unit),
            }))
          )
        }
      />
      {multi ? (
        <div className="grid gap-(--field-gap)">
          <div className="text-muted-foreground grid grid-cols-[minmax(0,1fr)_84px_20px] gap-(--field-gap)">
            <span>Dimensions ({draft.unit})</span>
            <span>Suffix</span>
          </div>
          {rows.map((row, index) => (
            <div
              key={row.id}
              className="grid grid-cols-[minmax(0,1fr)_84px_20px] items-center gap-(--field-gap)"
              onFocusCapture={() => setFocus(row.id)}
            >
              {fields(row, index)}
              <Input
                size="field"
                aria-label={"Suffix " + (index + 1)}
                value={row.suffix}
                onChange={(e) => update(row, { suffix: e.target.value })}
              />
              <Button
                variant="ghost"
                size="icon-field"
                aria-label={"Remove size " + (index + 1)}
                onClick={() => {
                  const remaining = rows.filter((item) => item !== row);
                  change(
                    remaining.length === 1
                      ? [{ ...remaining[0], suffix: "" }]
                      : remaining
                  );
                  setFocus(remaining[0].id);
                }}
              >
                <MinusIcon />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <FieldRow label="Size">{fields(active, 0)}</FieldRow>
      )}
      <Button
        size="field"
        variant="ghost"
        className={
          multi
            ? "justify-self-start"
            : "ms-(--field-label-width) justify-self-start"
        }
        disabled={invalid}
        onClick={add}
      >
        <PlusIcon />
        Add size
      </Button>
    </Section>
  );
};
