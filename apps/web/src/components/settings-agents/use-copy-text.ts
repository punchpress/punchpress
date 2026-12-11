import { useEffect, useState } from "react";

type CopyState = "idle" | "copied" | "failed";

const COPIED_RESET_MS = 1600;

export const useCopyText = () => {
  const [copyState, setCopyState] = useState<CopyState>("idle");

  useEffect(() => {
    if (copyState === "idle") {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setCopyState("idle");
    }, COPIED_RESET_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [copyState]);

  const copy = async (text: string) => {
    try {
      await window.navigator.clipboard.writeText(text);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  return { copy, copyState };
};
