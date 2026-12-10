import { useEffect } from "react";
import { useContainer } from "../../../embed/container-context";

export const useActiveTransformCursor = (cursor: string | null) => {
  const container = useContainer();

  useEffect(() => {
    if (!cursor) {
      return;
    }

    const previousCursor = container.style.getPropertyValue(
      "--active-transform-cursor"
    );
    const previousState = container.dataset.activeTransformCursor;
    container.dataset.activeTransformCursor = "true";
    container.style.setProperty("--active-transform-cursor", cursor);

    return () => {
      if (
        container.style.getPropertyValue("--active-transform-cursor") === cursor
      ) {
        if (previousCursor) {
          container.style.setProperty(
            "--active-transform-cursor",
            previousCursor
          );
        } else {
          container.style.removeProperty("--active-transform-cursor");
        }
      }

      if (previousState) {
        container.dataset.activeTransformCursor = previousState;
      } else {
        delete container.dataset.activeTransformCursor;
      }
    };
  }, [container, cursor]);
};
