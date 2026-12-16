import { createContext, useContext, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

type Prompt = {
  label: string;
  title: string;
  description: string;
  proceed: () => void;
};
type Navigation = {
  navigate: (action: () => void) => boolean;
  confirm: (prompt: Prompt) => void;
};
export const SettingsNavigation = createContext<Navigation | null>(null);
export function useSettingsNavigation() {
  const actions = useContext(SettingsNavigation);
  if (!actions)
    throw new Error("Settings navigation requires a settings window");
  return actions;
}
export function useSettingsWindow() {
  const popup = useRef<HTMLDivElement>(null);
  const [pending, confirm] = useState<Prompt | null>(null);
  const navigate = (action: () => void) => {
    if (popup.current?.querySelector("[data-settings-busy]")) return false;
    const dirty = popup.current?.querySelector<HTMLElement>(
      "[data-settings-dirty]"
    );
    if (!dirty) {
      action();
      return true;
    }
    const item = dirty.dataset.settingsDirty || "destination";
    confirm({
      label: "Discard",
      title: "Discard " + item + " changes?",
      description: "Your changes to this " + item + " haven’t been saved.",
      proceed: action,
    });
    return false;
  };
  const prompt = (
    <Dialog
      open={Boolean(pending)}
      onOpenChange={(next) => {
        if (!next) confirm(null);
      }}
    >
      <DialogPopup
        variant="prompt"
        showCloseButton={false}
        bottomStickOnMobile={false}
        blockOutsidePointerEvents
      >
        <DialogHeader>
          <DialogTitle>{pending?.title}</DialogTitle>
          <DialogDescription>{pending?.description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => confirm(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive-soft"
            onClick={() => {
              confirm(null);
              pending?.proceed();
            }}
          >
            {pending?.label}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
  return { popup, prompt, actions: { navigate, confirm } };
}
