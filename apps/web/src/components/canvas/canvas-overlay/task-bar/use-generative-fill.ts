import { useShowToast } from "@/components/ui/toast";
import { useGenerativeFillSession } from "../../../../editor-react/use-generative-fill-session";

export const useGenerativeFill = () => {
  const showToast = useShowToast();

  return useGenerativeFillSession((toast) => {
    showToast({ ...toast, priority: "high" });
  });
};
