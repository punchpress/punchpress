import { useEffect } from "react";

export const useElementStyleVar = (
  element: HTMLElement | null | undefined,
  propertyName: string,
  value: string | null,
  datasetKey?: string
) => {
  useEffect(() => {
    if (!(element && value)) {
      return;
    }

    const previousValue = element.style.getPropertyValue(propertyName);
    const previousState = datasetKey ? element.dataset[datasetKey] : undefined;

    if (datasetKey) {
      element.dataset[datasetKey] = "true";
    }
    element.style.setProperty(propertyName, value);

    return () => {
      if (element.style.getPropertyValue(propertyName) === value) {
        if (previousValue) {
          element.style.setProperty(propertyName, previousValue);
        } else {
          element.style.removeProperty(propertyName);
        }
      }

      if (datasetKey) {
        if (previousState) {
          element.dataset[datasetKey] = previousState;
        } else {
          delete element.dataset[datasetKey];
        }
      }
    };
  }, [datasetKey, element, propertyName, value]);
};
