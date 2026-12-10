import { showToast } from "@/components/ui/toast";

// Pixel commands settle asynchronously (PNG encode, raster prep); surface a
// failure as a toast instead of an unhandled rejection.
export const runPixelSelectionAction = (
  label: string,
  action: () => unknown
) => {
  Promise.resolve()
    .then(action)
    .catch((error) => {
      console.error(error);
      showToast({
        message: `${label} failed: ${
          error instanceof Error ? error.message : "Unknown error."
        }`,
        priority: "high",
        type: "error",
      });
    });
};
