import { useEffect, useState } from "react";

export const useLoadedImage = (src?: string) => {
  const [loadedImage, setLoadedImage] = useState<{
    image: HTMLImageElement;
    src: string;
  } | null>(null);

  useEffect(() => {
    if (!src) {
      return;
    }

    let active = true;
    const image = new Image();

    image.addEventListener("load", () => {
      if (active && image.naturalWidth > 0 && image.naturalHeight > 0) {
        setLoadedImage({ image, src });
      }
    });
    image.src = src;

    return () => {
      active = false;
    };
  }, [src]);

  return loadedImage?.src === src ? loadedImage : null;
};
