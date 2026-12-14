import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export const Example = () => {
  const [value, setValue] = useState(50);
  return (
    <div className="grid w-72 max-w-full gap-4">
      <Progress aria-label="Downloading update" value={value} />
      <div className="flex flex-wrap justify-center gap-1">
        {[0, 25, 50, 75, 100].map((percent) => (
          <Button
            aria-pressed={value === percent}
            key={percent}
            onClick={() => setValue(percent)}
            variant={value === percent ? "outline" : "ghost"}
          >
            {percent}%
          </Button>
        ))}
      </div>
    </div>
  );
};
