import { Checkbox } from "@/components/ui/checkbox";

export const Example = () => (
  <div className="grid gap-3">
    {["Visible", "Locked", "Mixed selection", "Unavailable"].map((name, i) => (
      <label
        className="flex items-center gap-2"
        htmlFor={name.split(" ").join("-")}
        key={name}
      >
        <Checkbox
          defaultChecked={i === 0}
          disabled={i === 3}
          id={name.split(" ").join("-")}
          indeterminate={i === 2}
        />
        {name}
      </label>
    ))}
  </div>
);
