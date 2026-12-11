import { InfoIcon as Info } from "@/components/icons/status";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const Example = () => {
  const messages = [
    "No layers selected.",
    "New fonts available.",
    "File saved.",
    "One font is missing.",
    "Export failed.",
  ];
  return (
    <div className="grid w-80 gap-2">
      {(["default", "info", "success", "warning", "error"] as const).map(
        (variant, i) => (
          <Alert key={variant} variant={variant}>
            <Info />
            <AlertTitle className="capitalize">{variant}</AlertTitle>
            <AlertDescription>{messages[i]}</AlertDescription>
          </Alert>
        )
      )}
    </div>
  );
};
