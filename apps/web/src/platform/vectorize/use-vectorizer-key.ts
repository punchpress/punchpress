import { useEffect, useState } from "react";
export const useVectorizerKey = () => {
  const [configured, setConfigured] = useState<boolean>();
  useEffect(() => {
    let live = true;
    window.electron?.vectorizer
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
