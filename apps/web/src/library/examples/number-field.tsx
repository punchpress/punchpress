import { useState } from "react";
import { NumberField } from "@/components/panels/properties/number-field";

export const Example = () => {
  const [n, set] = useState(128);
  return (
    <div className="w-36">
      <NumberField min={1} onValueChange={set} value={n} />
    </div>
  );
};
