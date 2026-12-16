import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CollectionShelf } from "./collection-shelf";
import { FontRow } from "./font-row";
import { useActiveFont, useBrowser } from "./use-font-browser";

export const FontPickerOptionList = () => {
  const b = useBrowser();
  const { active, keyboard } = useActiveFont();
  const [firstRow, setFirstRow] = useState(0);
  const { columns } = b;
  const rowHeight = b.quick
    ? 29.5
    : Math.ceil(b.size * b.lines * b.lineHeight) +
      (b.family ? 32 : 44) +
      b.detailHeight;
  const count = b.rows.length;
  const filingIndex = b.filing
    ? b.rows.findIndex((row) => row.font.id === b.filing?.id)
    : -1;
  const shelfTop = (Math.floor(filingIndex / columns) + 1) * rowHeight;
  const shelfHeight = filingIndex < 0 ? 0 : 110;
  const rowTop = (i: number) => {
    const y = Math.floor(i / columns) * rowHeight;
    return y < shelfTop ? y : y + shelfHeight;
  };
  const toFirstRow = useCallback(
    (scrollTop: number) =>
      Math.max(0, Math.floor((scrollTop - shelfHeight) / rowHeight) - 2),
    [rowHeight, shelfHeight]
  );
  const start = firstRow * columns;
  const end =
    start + (Math.ceil((560 + shelfHeight) / rowHeight) + 4) * columns;
  const index =
    keyboard && active
      ? b.rows.findIndex((row) => row.font.id === active.id)
      : -1;
  const anchor = useRef(0);
  const filter = JSON.stringify([
    b.page,
    b.scope,
    b.family,
    b.query,
    b.category,
  ]);
  const browse = useRef({ filter, position: 0, columns, rowHeight });
  const layout = useRef({ columns, rowHeight, filter });
  const listRef = useCallback(
    (list: HTMLDivElement | null) => {
      if (!list) return;
      const previous = layout.current;
      layout.current = { columns, rowHeight, filter };
      if (previous.filter !== filter) {
        const saved = browse.current;
        const position = saved.filter === filter ? saved.position : 0;
        anchor.current = Math.floor(position / saved.rowHeight) * saved.columns;
        list.scrollTop =
          saved.columns === columns && saved.rowHeight === rowHeight
            ? position
            : Math.floor(anchor.current / columns) * rowHeight;
        setFirstRow(toFirstRow(list.scrollTop));
      } else if (
        previous.columns !== columns ||
        previous.rowHeight !== rowHeight
      ) {
        list.scrollTop = Math.floor(anchor.current / columns) * rowHeight;
        setFirstRow(toFirstRow(list.scrollTop));
      }
      if (index < 0) return;
      const y = Math.floor(index / columns) * rowHeight;
      const top = y < shelfTop ? y : y + shelfHeight;
      if (top < list.scrollTop) {
        list.scrollTop = top;
        setFirstRow(toFirstRow(top));
      } else if (top + rowHeight > list.scrollTop + list.clientHeight) {
        const nextTop = top + rowHeight - list.clientHeight;
        list.scrollTop = nextTop;
        setFirstRow(toFirstRow(nextTop));
      }
    },
    [index, rowHeight, columns, filter, shelfTop, shelfHeight, toFirstRow]
  );
  const [previous, setPrevious] = useState(filter);
  if (previous !== filter) {
    setPrevious(filter);
    setFirstRow(0);
  }
  if (!count)
    return (
      <div className="text-muted-foreground flex min-h-22 flex-1 flex-col items-center justify-center gap-2">
        No matching fonts.
        <Button
          type="button"
          variant="outline"
          onClick={() => (b.family ? b.setQuery("") : b.changePage("Browse"))}
        >
          {b.family ? "Show all styles" : "Browse all fonts"}
        </Button>
      </div>
    );
  const activeId = active?.id ?? null;
  return (
    <div
      className="min-h-0 overflow-y-auto overscroll-contain"
      ref={listRef}
      onScroll={(event) => {
        const top = event.currentTarget.scrollTop;
        const position =
          top <= shelfTop ? top : Math.max(shelfTop, top - shelfHeight);
        anchor.current = Math.floor(position / rowHeight) * columns;
        if (!b.family)
          browse.current = { filter, position, columns, rowHeight };
        const nextRow = toFirstRow(top);
        if (nextRow !== firstRow) {
          setFirstRow(nextRow);
        }
      }}
      onPointerLeave={() => {
        if (!keyboard) b.setActive(null);
      }}
    >
      <div
        className="relative"
        style={{ height: Math.ceil(count / columns) * rowHeight + shelfHeight }}
      >
        {b.rows.slice(start, end).map(({ font, family }, offset) => {
          const i = start + offset;
          return (
            <div
              key={font.id}
              className="absolute"
              style={{
                top: rowTop(i),
                left: ((i % columns) * 100) / columns + "%",
                width: 100 / columns + "%",
                height: rowHeight,
              }}
            >
              <FontRow
                font={font}
                isActive={activeId === font.id}
                styles={family.length}
              />
            </div>
          );
        })}
        {b.filing && filingIndex >= 0 && (
          <div
            key={"filing-" + b.filing.id}
            className="absolute inset-x-0 pb-1"
            style={{ top: shelfTop, height: shelfHeight }}
          >
            <CollectionShelf />
          </div>
        )}
      </div>
    </div>
  );
};
