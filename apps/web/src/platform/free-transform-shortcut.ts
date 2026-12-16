const desktop =
  typeof window !== "undefined" && Boolean(window.electron?.versions);

export const freeTransformShortcut = {
  keys: desktop ? "⌘T" : "⌥⌘T",
  title: desktop
    ? "Free Transform (Cmd/Ctrl+T)"
    : "Free Transform (Cmd/Ctrl+Alt+T)",
};
