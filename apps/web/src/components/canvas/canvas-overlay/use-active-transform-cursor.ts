import { useContainer } from "../../../embed/container-context";
import { useElementStyleVar } from "../../../platform/use-element-style-var";

export const useActiveTransformCursor = (cursor: string | null) => {
  const container = useContainer();

  useElementStyleVar(
    container,
    "--active-transform-cursor",
    cursor,
    "activeTransformCursor"
  );
};
