import { readDesignPreview } from "@punchpress/desktop-ipc/design-preview";
import { useState, useEffect } from "react";
import { renderSvgPreview } from "./svg-preview";
import type { PunchRecentDocument } from "./web-document-files-types";

const readPreview = async ({ filePath, fileHandle }: PunchRecentDocument) => {
  if (filePath)
    return window.electron?.documentFiles.getRecentPreview(filePath);
  if (
    !fileHandle ||
    (await fileHandle.queryPermission({ mode: "read" })) !== "granted"
  )
    return null;
  const file = await fileHandle.getFile();
  if (file.name.toLowerCase().endsWith(".design"))
    return readDesignPreview(file);
  if (file.size > 32 * 1024 * 1024 || !file.name.toLowerCase().endsWith(".svg"))
    return null;
  return file.arrayBuffer();
};

const thumbnail = async (entry: PunchRecentDocument) => {
  const bytes = await readPreview(entry);
  if (!bytes) return null;
  return renderSvgPreview(
    bytes,
    460,
    entry.fileName.toLowerCase().endsWith(".design")
      ? "image/png"
      : "image/svg+xml"
  );
};

const queue: (() => Promise<void>)[] = [];
let running = 0;
const next = () => {
  const task = queue.shift();
  if (!task) return;
  running++;
  void task().finally(() => {
    running--;
    next();
  });
};

export const useRecentPreview = (entry: PunchRecentDocument) => {
  const [element, ref] = useState<HTMLButtonElement | null>(null);
  const [preview, setPreview] =
    useState<Awaited<ReturnType<typeof thumbnail>>>();
  useEffect(() => {
    if (!element) return;
    let canceled = false;
    const observer = new IntersectionObserver(
      (items) => {
        if (!items.some((item) => item.isIntersecting)) return;
        observer.disconnect();
        queue.push(async () => {
          if (canceled) return;
          const result = await thumbnail(entry).catch(() => null);
          if (!canceled) setPreview(result);
        });
        if (running < 3) next();
      },
      { rootMargin: "180px" }
    );
    observer.observe(element);
    return () => {
      canceled = true;
      observer.disconnect();
    };
  }, [element, entry]);
  return { ref, preview };
};
