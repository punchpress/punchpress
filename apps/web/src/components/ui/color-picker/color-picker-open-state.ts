export interface ColorPickerFieldProps {
  className?: string;
  onChange: (value: string) => void;
  onInteractionEnd?: () => void;
  onInteractionStart?: () => void;
  placeholder?: string;
  size?: "field";
  stateKey?: string;
  value?: string | null;
}

interface ColorPickerOpenEntry {
  open: boolean;
  resetTimeoutId: number | null;
}

const colorPickerOpenStateByEditor = new WeakMap<
  object,
  Map<string, ColorPickerOpenEntry>
>();

export const getColorPickerOpenEntry = (editor: object, stateKey: string) => {
  let editorState = colorPickerOpenStateByEditor.get(editor);

  if (!editorState) {
    editorState = new Map();
    colorPickerOpenStateByEditor.set(editor, editorState);
  }

  let entry = editorState.get(stateKey);

  if (!entry) {
    entry = {
      open: false,
      resetTimeoutId: null,
    };
    editorState.set(stateKey, entry);
  }

  return entry;
};
