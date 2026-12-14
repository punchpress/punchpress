import { useState, useEffect } from "react";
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
  if (file.size > 32 * 1024 * 1024 || !file.name.toLowerCase().endsWith(".svg"))
    return null;
  return file.arrayBuffer();
};

const isLightInk = (pixels: Uint8ClampedArray) => {
  let ink = 0;
  let brightness = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] ?? 0;
    ink += alpha;
    brightness +=
      alpha * ((pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0));
  }
  return ink > 0 && brightness / ink > 3 * 180;
};

const thumbnail = async (entry: PunchRecentDocument) => {
  const bytes = await readPreview(entry);
  if (!bytes) return null;
  const url = URL.createObjectURL(new Blob([bytes], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = 460 / Math.max(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return {
      dark: isLightInk(pixels),
      src: canvas.toDataURL("image/webp", 0.9),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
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
