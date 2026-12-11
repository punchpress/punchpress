import { Separator } from "@/components/ui/separator";

export const Example = () => (
  <div className="grid w-56 gap-3">
    <div className="flex h-5 items-center gap-4">
      Fill
      <Separator orientation="vertical" />
      Stroke
    </div>
    <Separator />
    Effects
  </div>
);
