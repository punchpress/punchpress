import { useEditor } from "./use-editor";

export const useChromeProps = () => {
  const editor = useEditor();

  return { "data-pp-chrome": editor.id };
};
