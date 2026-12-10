import { useEditor } from "./use-editor";

// Spread on host chrome outside the container (toolbars, panels, and popover
// content portaled to `document.body`). Pressing it keeps this editor focused
// and blurs any other editor on the page.
export const useChromeProps = () => {
  const editor = useEditor();

  return { "data-pp-chrome": editor.id };
};
