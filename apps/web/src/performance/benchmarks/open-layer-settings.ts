import type { PerformanceBenchmarkContext } from "../performance-benchmark-types";

export const openLayerSettings = async (
  title: "Fill" | "Shadow" | "Stroke",
  waitForFrames: PerformanceBenchmarkContext["waitForFrames"]
) => {
  const trigger = document.querySelector(
    `[data-properties-panel] button[aria-label="${title} settings"]`
  );

  if (!(trigger instanceof HTMLElement)) {
    throw new Error(`Unable to find the ${title} settings button`);
  }

  trigger.click();
  await waitForFrames(2);

  if (trigger.getAttribute("aria-expanded") !== "true") {
    throw new Error(`The ${title} settings popover did not open`);
  }
};
