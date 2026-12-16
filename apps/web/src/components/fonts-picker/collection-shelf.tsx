import { useState, useCallback } from "react";
import { CheckIcon, PlusIcon, CloseIcon } from "@/components/icons/editing";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CollectionStack, NewCollectionCard } from "./collection-stack";
import { toggleId, useBrowser } from "./use-font-browser";

export const CollectionShelf = () => {
  const b = useBrowser();
  const font = b.filing;
  const collections = b.library.collections;
  const count = b.quick ? 2 : 3;
  const [start, setStart] = useState(0);
  const [creating, setCreating] = useState(!collections.length);
  const [name, setName] = useState("");
  const trimmed = name.trim();
  const valid =
    trimmed &&
    !collections.some((c) => c.name.toLowerCase() === trimmed.toLowerCase());
  const reveal = useCallback((el: HTMLDivElement | null) => {
    el?.scrollIntoView({ block: "nearest" });
  }, []);
  const focus = useCallback((el: HTMLInputElement | null) => {
    el?.focus();
  }, []);
  if (!font) return null;
  const create = () => {
    if (!valid) return;
    b.save({
      ...b.library,
      collections: [...collections, { name: trimmed, ids: [font.id] }],
    });
    setName("");
    setStart(Math.floor(collections.length / count) * count);
    setCreating(false);
  };
  const toggle = (label: string, addOnly: boolean) => {
    const items = collections.map((c) => {
      if (c.name !== label || (addOnly && c.ids.includes(font.id))) return c;
      return { ...c, ids: toggleId(c.ids, font.id) };
    });
    b.save({ ...b.library, collections: items });
    if (b.scope === "Collection · " + label) b.setFiling(null);
  };
  return (
    <div
      ref={reveal}
      className="flex h-full flex-col rounded-(--surface-radius) bg-(--control-surface) p-1"
    >
      <div className="flex items-center gap-0.5">
        <span
          title={font.fullName}
          className="me-auto truncate ps-1.5 font-medium"
        >
          {b.quick ? font.fullName : "Collections for " + font.fullName}
        </span>
        {!creating && collections.length > count && (
          <>
            <Button
              variant="ghost"
              size="icon-chrome"
              aria-label="Previous collections"
              disabled={start === 0}
              onClick={() => setStart(start - count)}
            >
              <ChevronLeftIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon-chrome"
              aria-label="Next collections"
              disabled={start + count >= collections.length}
              onClick={() => setStart(start + count)}
            >
              <ChevronRightIcon />
            </Button>
          </>
        )}
        {!creating && (
          <Button
            title="New collection"
            aria-label="New collection"
            size="icon-chrome"
            variant="ghost"
            onClick={() => setCreating(true)}
          >
            <PlusIcon />
          </Button>
        )}
        <Button
          aria-label="Done"
          title="Done"
          variant="ghost"
          size="icon-chrome"
          onClick={() => {
            b.setFiling(null);
            b.setActive(null);
            b.focusSearch();
          }}
        >
          <CloseIcon />
        </Button>
      </div>
      {creating ? (
        <form
          className="flex flex-1 items-center gap-1 px-1"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          {(!b.quick || !collections.length) && (
            <NewCollectionCard font={font} />
          )}
          <Input
            nativeInput
            className="bg-popover min-w-0 flex-1"
            aria-label="New collection"
            placeholder="New collection"
            maxLength={64}
            value={name}
            ref={focus}
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            type="submit"
            disabled={!valid}
            aria-label="Create collection"
            size="icon-chrome"
          >
            <CheckIcon />
          </Button>
          {collections.length > 0 && (
            <Button variant="ghost" onClick={() => setCreating(false)}>
              Cancel
            </Button>
          )}
        </form>
      ) : (
        <div
          className={cn(
            "grid min-h-0 flex-1 gap-1",
            b.quick ? "grid-cols-2" : "grid-cols-3"
          )}
        >
          {collections.slice(start, start + count).map((item, i) => (
            <CollectionStack
              key={item.name}
              item={item}
              position={start + i}
              toggle={toggle}
            />
          ))}
        </div>
      )}
    </div>
  );
};
