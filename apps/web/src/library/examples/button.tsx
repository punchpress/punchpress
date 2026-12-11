import { PlusIcon as Plus } from "@/components/icons/editing";

import { Button } from "@/components/ui/button";
import { useShowToast } from "@/components/ui/toast";

export const Example = () => {
  const show = useShowToast();
  const save = () =>
    show({ message: "Sample action triggered", type: "success" });
  return (
    <div className="grid gap-6 text-xs">
      {(["chrome", "field", "toolbar"] as const).map((size) => (
        <div className="flex flex-wrap items-center gap-2" key={size}>
          <span className="w-16 text-muted-foreground capitalize">{size}</span>
          <Button onClick={save} size={size}>
            Save
          </Button>
          <Button onClick={save} size={size} variant="outline">
            Outline
          </Button>
          <Button onClick={save} size={size} variant="secondary">
            Secondary
          </Button>
          <Button onClick={save} size={size} variant="ghost">
            Ghost
          </Button>
          <Button disabled size={size}>
            Disabled
          </Button>
          <Button
            aria-label="Add"
            onClick={save}
            size={`icon-${size}`}
            title="Add"
            variant="outline"
          >
            <Plus />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button onClick={save} variant="destructive-soft">
          Delete layer
        </Button>
        <Button onClick={save} variant="destructive-outline">
          Remove
        </Button>
        <Button onClick={save} variant="tab">
          Tab action
        </Button>
      </div>
    </div>
  );
};
