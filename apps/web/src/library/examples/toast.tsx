import { Button } from "@/components/ui/button";
import { useShowToast } from "@/components/ui/toast";

export const Example = () => {
  const show = useShowToast();
  const messages = [
    "Selection cleared",
    "Changes saved",
    "Missing font",
    "Export failed",
    "Loading fonts…",
  ];
  return (
    <>
      {(["info", "success", "warning", "error", "loading"] as const).map(
        (type, i) => (
          <Button
            className="capitalize"
            key={type}
            onClick={() => show({ message: messages[i], type, timeout: 2500 })}
            variant="outline"
          >
            {type}
          </Button>
        )
      )}
      <Button
        onClick={() =>
          show({
            message: "Layer deleted",
            actionProps: {
              children: "Undo",
              onClick: () =>
                show({ message: "Layer restored", type: "success" }),
            },
          })
        }
        variant="outline"
      >
        Action
      </Button>
      <Button
        onClick={() =>
          show({
            type: "warning",
            message:
              "Two fonts are unavailable. Choose replacements in Text properties before exporting.",
          })
        }
        variant="outline"
      >
        Long message
      </Button>
    </>
  );
};
