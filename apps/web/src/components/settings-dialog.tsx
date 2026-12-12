import { useState } from "react";
import { PaletteIcon } from "@/components/icons/color";
import { SendIcon } from "@/components/icons/status";
import { BotIcon, BugIcon } from "@/components/icons/system";
import { Dialog, DialogPanel, DialogPopup } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { SettingsAgentsPanel } from "./settings-agents/settings-agents-panel";
import { SettingsDialogAppearancePanel } from "./settings-dialog-appearance-panel";
import { SettingsDialogDebugPanel } from "./settings-dialog-debug-panel";
import { SettingsExportTargetsPanel } from "./settings-export-targets/settings-export-targets-panel";

interface SettingsNavItem {
  icon: typeof PaletteIcon;
  id: SectionId;
  isAvailable?: () => boolean;
  label: string;
}

interface SettingsNavSection {
  isAvailable?: () => boolean;
  items: SettingsNavItem[];
  label: string;
}

const SECTION_PANELS = {
  agents: SettingsAgentsPanel,
  appearance: SettingsDialogAppearancePanel,
  debug: () => <SettingsDialogDebugPanel isActive />,
  "export-targets": SettingsExportTargetsPanel,
};

type SectionId = keyof typeof SECTION_PANELS;

const NAV_SECTIONS: SettingsNavSection[] = [
  {
    label: "General",
    items: [{ id: "appearance", label: "Appearance", icon: PaletteIcon }],
  },
  {
    label: "Integrations",
    items: [
      {
        id: "agents",
        label: "Agents",
        icon: BotIcon,
        isAvailable: () => Boolean(window.electron?.agents),
      },
      {
        id: "export-targets",
        label: "Export Targets",
        icon: SendIcon,
        isAvailable: () => Boolean(window.electron?.exportTargets),
      },
    ],
  },
  {
    label: "Developer",
    items: [{ id: "debug", label: "Debug", icon: BugIcon }],
  },
];

const DEFAULT_SECTION_ID: SectionId = "appearance";

export const SettingsDialog = ({
  onOpenChange,
  open,
}: {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => {
  const [activeSectionId, setActiveSectionId] =
    useState<SectionId>(DEFAULT_SECTION_ID);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setActiveSectionId(DEFAULT_SECTION_ID);
    }
  }

  const SectionPanel = SECTION_PANELS[activeSectionId];

  const visibleSections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.isAvailable?.() ?? true),
  })).filter(
    (section) => (section.isAvailable?.() ?? true) && section.items.length > 0
  );

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogPopup
        bottomStickOnMobile={false}
        className="max-w-3xl md:h-[480px]"
        showCloseButton
      >
        <DialogPanel className="p-0 md:h-full" scrollFade={false}>
          <div className="grid min-h-[480px] md:h-full md:min-h-0 md:grid-cols-[180px_1fr]">
            {/* Left nav */}
            <aside className="bg-muted/40 border-b p-(--dialog-pad) md:border-r md:border-b-0">
              <nav
                aria-label="Settings sections"
                className="flex flex-col gap-4"
              >
                {visibleSections.map((section) => (
                  <div className="flex flex-col gap-0.5" key={section.label}>
                    <span className="px-(--menu-item-px) pb-(--section-title-gap) text-(length:--section-title-text) font-semibold tracking-(--section-title-tracking) text-(--section-title-color) [text-transform:var(--section-title-case)]">
                      {section.label}
                    </span>
                    {section.items.map((item) => (
                      <button
                        aria-pressed={activeSectionId === item.id}
                        className={cn(
                          "flex h-(--menu-item-height) items-center gap-2 rounded-(--chrome-radius) px-(--menu-item-px) text-left text-(length:--chrome-text) font-medium",
                          activeSectionId === item.id
                            ? "bg-secondary text-secondary-foreground"
                            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                        )}
                        key={item.id}
                        onClick={() => setActiveSectionId(item.id)}
                        type="button"
                      >
                        <item.icon className="size-(--chrome-icon) opacity-60" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                ))}
              </nav>
            </aside>

            {/* Content */}
            <section className="flex min-h-0 flex-col gap-5 overflow-y-auto p-(--dialog-pad) pe-[calc(var(--dialog-pad)*2)]">
              <SectionPanel />
            </section>
          </div>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
};
