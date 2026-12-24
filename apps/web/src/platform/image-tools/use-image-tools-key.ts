import { useEffect, useState } from "react";
export const useImageToolsKey = () => {
  const [configured, setConfigured] = useState<boolean>();
  useEffect(() => {
    let live = true;
    window.electron?.imageTools
      ?.configured()
      .then((value) => {
        if (live) setConfigured(value);
      })
      .catch(() => {
        if (live) setConfigured(false);
      });
    return () => {
      live = false;
    };
  }, []);
  return { configured, setConfigured };
};
