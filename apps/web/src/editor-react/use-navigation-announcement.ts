import { useEffect, useState } from "react";
import { useEditor } from "./use-editor";

export const useNavigationAnnouncement = () => {
  const editor = useEditor();
  const [message, setMessage] = useState("");
  useEffect(
    () =>
      editor.viewport.subscribeNavigation((zoom) => {
        setMessage(`Zoom ${Number((zoom * 100).toFixed(2))}%`);
      }),
    [editor]
  );
  return message;
};
