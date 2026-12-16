import { type CSSProperties, useMemo, useRef, useState } from "react";
import { ImageIcon } from "@/components/icons/documents";
import { useElementSize } from "@/platform/use-element-size";
import { useRecentPreview } from "@/platform/use-recent-preview";
import type { PunchRecentDocument } from "@/platform/web-document-files";
import "./light-table.css";

const turns = [-3, 2, -2, 3, -2, 2, -2, 1.5, -2.5, -3, 2, -2];
const extension = /\.(?:design|svg)$/i;
const month = new Intl.DateTimeFormat(undefined, { month: "short" });
const monthAndYear = new Intl.DateTimeFormat(undefined, {
  month: "short",
  year: "numeric",
});
const dateLabel = (value: string) => {
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return "Today";
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  if (now.getTime() - date.getTime() < 7 * 86400000) return "Past week";
  if (now.getTime() - date.getTime() < 14 * 86400000) return "Last week";
  if (!Number.isFinite(date.getTime())) return "Earlier";
  return (
    date.getFullYear() === now.getFullYear() ? month : monthAndYear
  ).format(date);
};

const DRAG_THRESHOLD_PX = 6;

const Preview = ({
  entry,
  height,
  index,
  isDimmed,
  isOpening,
  tidy,
  onOpen,
}: {
  entry: PunchRecentDocument;
  height: number;
  index: number;
  isDimmed: boolean;
  isOpening: boolean;
  tidy: boolean;
  onOpen: (entry: PunchRecentDocument) => void;
}) => {
  const { ref, preview } = useRecentPreview(entry);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const drag = useRef({ x: 0, y: 0, moved: false });
  const title = entry.fileName.replace(extension, "");
  const turn = tidy ? 0 : turns[index % turns.length];
  const updatedLabel = dateLabel(entry.lastOpenedAt);
  const isLocked = isOpening || isDimmed;

  return (
    <button
      type="button"
      ref={ref}
      className="home-print"
      aria-busy={isOpening || undefined}
      aria-disabled={isLocked || undefined}
      data-dimmed={isDimmed ? "true" : undefined}
      data-dragging={isDragging ? "true" : undefined}
      data-opening={isOpening ? "true" : undefined}
      title={entry.filePath ?? entry.fileName}
      style={
        {
          "--home-turn": `${turn}deg`,
          translate: `${offset.x}px ${offset.y}px`,
        } as CSSProperties
      }
      onPointerDown={(event) => {
        if (isLocked) return;
        drag.current = {
          x: event.clientX - offset.x,
          y: event.clientY - offset.y,
          moved: false,
        };
        if (event.button === 0 && event.pointerType === "mouse" && !tidy)
          event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (
          isLocked ||
          !event.currentTarget.hasPointerCapture(event.pointerId) ||
          event.pointerType !== "mouse"
        )
          return;
        const x = event.clientX - drag.current.x;
        const y = event.clientY - drag.current.y;
        if (
          Math.hypot(x - offset.x, y - offset.y) < DRAG_THRESHOLD_PX &&
          !drag.current.moved
        )
          return;
        drag.current.moved = true;
        setIsDragging(true);
        setOffset({
          x: Math.max(-22, Math.min(22, x)),
          y: Math.max(-18, Math.min(18, y)),
        });
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        setIsDragging(false);
      }}
      onPointerCancel={() => {
        drag.current.moved = false;
        setIsDragging(false);
      }}
      onClick={(event) => {
        if (isLocked) return;
        if (!event.detail || !drag.current.moved) onOpen(entry);
      }}
    >
      <span className="home-sheet">
        {preview ? (
          <img
            alt=""
            style={{ maxHeight: height }}
            data-dark={preview.dark}
            src={preview.src}
            draggable={false}
          />
        ) : (
          <span
            className="home-proof"
            data-loading={preview === undefined ? "true" : undefined}
            style={{ maxHeight: height }}
          >
            {preview === null && <ImageIcon className="size-7" />}
          </span>
        )}
        {isOpening && (
          <span className="home-opening-overlay" role="status">
            <span className="home-opening-badge">
              <span aria-hidden="true" className="home-spinner" />
              Opening…
            </span>
          </span>
        )}
      </span>
      <span className="home-meta">
        <span className="home-caption">{title}</span>
        <span className="home-date">
          {isOpening ? "Opening…" : updatedLabel}
        </span>
      </span>
    </button>
  );
};

interface Props {
  entries: PunchRecentDocument[];
  openingId?: string | null;
  width: number;
  tidy: boolean;
  onOpen: (entry: PunchRecentDocument) => void;
}

export const LightTable = ({
  entries,
  openingId = null,
  width,
  tidy,
  onOpen,
}: Props) => {
  const [viewport, ref] = useState<HTMLDivElement | null>(null);
  const size = useElementSize(viewport?.parentElement ?? null);
  const [scroll, setScroll] = useState(0);
  const columns = Math.max(1, Math.round((size.width - 125) / width));
  const row = Math.max(
    100,
    Math.round(Math.min(width * 1.15, (size.width - 128) / columns) * 0.84)
  );
  const limit = Math.max(
    0,
    Math.ceil(entries.length / columns) * row + 96 - size.height
  );
  const first = Math.max(0, Math.floor(scroll / row) - 2);
  const last = Math.min(
    Math.ceil(entries.length / columns),
    Math.ceil((scroll + size.height) / row) + 2
  );
  const stops = useMemo(() => {
    const labels = new Map<string, number>();
    const travel = Math.max(1, size.height - 124);
    let previous = -100;
    for (const [index, entry] of entries.entries()) {
      const label = dateLabel(entry.lastOpenedAt);
      const position = limit
        ? Math.min(1, (Math.floor(index / columns) * row) / limit)
        : 0;
      if (!labels.has(label) && position * travel - previous >= 60) {
        labels.set(label, position);
        previous = position * travel;
      }
    }
    return labels;
  }, [entries, columns, limit, row, size.height]);
  const current = Array.from(stops)
    .filter(([, position]) => position * limit <= scroll + 1)
    .at(-1)?.[0];
  const seek = (value: number) => viewport?.scrollTo({ top: value });
  return (
    <>
      <div
        ref={ref}
        className="home-viewport"
        data-end={scroll >= limit - 1}
        onScroll={(event) => setScroll(event.currentTarget.scrollTop)}
      >
        {size.width > 0 && (
          <div
            className="home-grid"
            style={{
              gridTemplateColumns: `repeat(${columns},minmax(0,1fr))`,
              gridAutoRows: row,
              paddingTop: first * row + 22,
              paddingBottom:
                74 + (Math.ceil(entries.length / columns) - last) * row,
              paddingRight: limit ? 102 : 24,
              paddingLeft: limit ? 26 : 24,
            }}
          >
            {entries
              .slice(first * columns, last * columns)
              .map((entry, index) => (
                <Preview
                  entry={entry}
                  height={Math.round(row * 0.72)}
                  index={first * columns + index}
                  isDimmed={Boolean(openingId) && openingId !== entry.id}
                  isOpening={openingId === entry.id}
                  key={entry.id}
                  tidy={tidy}
                  onOpen={onOpen}
                />
              ))}
          </div>
        )}
      </div>
      {limit > 0 && (
        <div className="home-timeline">
          <input
            type="range"
            aria-label="Scroll through recent designs"
            min={0}
            max={limit}
            value={Math.min(limit, Math.round(scroll))}
            onChange={(event) => seek(event.target.valueAsNumber)}
          />
          <div className="home-stops">
            {Array.from(stops, ([label, position]) => (
              <button
                type="button"
                key={label}
                aria-current={current === label}
                style={{ top: `${position * 100}%` }}
                onClick={() => seek(position * limit)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
