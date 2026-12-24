export const OVERVIEW_LOD_ZOOM_THRESHOLD = 0.2;

export const setOverviewLod = (element: HTMLElement, isOverview: boolean) => {
  if (isOverview === (element.dataset.canvasLod === "overview")) {
    return;
  }

  if (isOverview) {
    element.dataset.canvasLod = "overview";
  } else {
    delete element.dataset.canvasLod;
  }
};
