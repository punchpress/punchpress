import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Example = () => (
  <div className="grid w-52 gap-2">
    <Label htmlFor="frame-title">Frame title</Label>
    <Input defaultValue="Poster" id="frame-title" />
  </div>
);
