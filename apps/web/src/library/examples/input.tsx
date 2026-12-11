import { Input } from "@/components/ui/input";

export const Example = () => (
  <div className="grid w-60 gap-3">
    <Input aria-label="Document title" defaultValue="Island Lights" />
    <Input aria-label="Layer name" placeholder="Layer name" size="field" />
    <Input aria-label="Source" defaultValue="Imported SVG" disabled />
  </div>
);
