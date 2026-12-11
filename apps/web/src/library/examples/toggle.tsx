import {
  BoldIcon as Bold,
  ItalicIcon as Italic,
} from "@/components/icons/type";

import { Toggle } from "@/components/ui/toggle";

export const Example = () => (
  <>
    <Toggle
      aria-label="Bold"
      defaultPressed
      size="icon-toolbar"
      variant="accent"
    >
      <Bold />
    </Toggle>
    <Toggle aria-label="Italic" size="icon-toolbar">
      <Italic />
    </Toggle>
    <Toggle disabled size="field">
      Locked
    </Toggle>
  </>
);
