import { createContext, useContext } from "react";

export type FieldLabels = "left" | "inline";

const FieldLabelsContext = createContext<FieldLabels>("left");

export const useFieldLabels = () => useContext(FieldLabelsContext);

export const FieldLabelsProvider = ({
  children,
  labels,
}: {
  children: React.ReactNode;
  labels: FieldLabels;
}) => {
  return (
    <FieldLabelsContext.Provider value={labels}>
      {children}
    </FieldLabelsContext.Provider>
  );
};
