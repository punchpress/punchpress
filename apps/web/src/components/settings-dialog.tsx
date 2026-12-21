import { useRef, useState } from "react";
import { CloseIcon } from "@/components/icons/editing";
import { SearchIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspace } from "@/workspace/use-workspace";
import {
  SettingsNavigation,
  useSettingsWindow,
  useSettingsNavigation,
} from "./settings/settings-navigation";
import {
  findSettings,
  lastSection,
  rememberSection,
  revealSetting,
  sections,
} from "./settings/settings-sections";

const SettingsPage = ({ initialSection }: { initialSection?: string }) => {
  const available = sections.filter(
    (section) => !section.available || section.available()
  );
  const [active, setActive] = useState(
    () =>
      available.find((section) => section.label === initialSection) ??
      lastSection(available)
  );
  const body = useRef<HTMLElement>(null);
  const [revision, setRevision] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const links = useRef<HTMLElement>(null);
  const focusLink = (index: number) => {
    const items = links.current?.querySelectorAll("button");
    if (items?.length) items[(index + items.length) % items.length]?.focus();
  };
  const [query, setQuery] = useState("");
  const visible = findSettings(available, query);
  const { navigate } = useSettingsNavigation();
  const select = ({ section, setting }: (typeof visible)[number]) => {
    const nested = body.current?.querySelector("[data-settings-back]");
    if (section === active && !setting && !nested) {
      setQuery("");
      return;
    }
    navigate(() => {
      if (nested) setRevision((value) => value + 1);
      setActive(section);
      rememberSection(section);
      setQuery("");
      requestAnimationFrame(() => {
        if (setting) revealSetting(body.current, setting.id);
        else if (query) focusLink(available.indexOf(section));
      });
    });
  };
  return (
    <div className="settings-page">
      <aside className="settings-sidebar">
        <DialogTitle className="settings-title">Settings</DialogTitle>
        <div className="settings-search">
          <Input
            ref={search}
            aria-label="Search settings"
            type="search"
            placeholder="Search settings"
            leading={<SearchIcon className="size-(--chrome-icon)" />}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                focusLink(event.key === "ArrowDown" ? 0 : -1);
              }
              if (event.key === "Enter" && visible[0]) {
                event.preventDefault();
                select(visible[0]);
              }
              if (event.key === "Escape" && query) {
                event.preventDefault();
                event.stopPropagation();
                setQuery("");
              }
            }}
          />
          {query ? (
            <Button
              variant="ghost"
              size="icon-field"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                search.current?.focus();
              }}
            >
              <CloseIcon className="size-3" />
            </Button>
          ) : (
            <Kbd aria-hidden="true">/</Kbd>
          )}
        </div>
        <div className="settings-compact">
          <Select
            value={active.label}
            onValueChange={(value) => {
              const next = available.find((section) => section.label === value);
              if (next) select({ section: next });
            }}
          >
            <SelectTrigger aria-label="Settings section">
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {available.map((section) => (
                <SelectItem value={section.label} key={section.label}>
                  <section.icon className="size-(--chrome-icon)" />
                  {section.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>
        <nav ref={links} aria-label="Settings sections">
          {visible.map(({ section, setting }, index) => (
            <div className="settings-link" key={setting?.id ?? section.label}>
              {(setting
                ? section.label !== visible[index - 1]?.section.label
                : visible[index - 1]?.section.group !== section.group) && (
                <div className="settings-label">
                  {setting ? section.label : section.group}
                </div>
              )}
              <Button
                variant="ghost"
                size="toolbar"
                className="w-full justify-start gap-2"
                aria-current={
                  !setting && section === active ? "page" : undefined
                }
                onClick={() => select({ section, setting })}
                onKeyDown={(event) => {
                  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                    event.preventDefault();
                    focusLink(index + (event.key === "ArrowUp" ? -1 : 1));
                  }
                }}
              >
                <section.icon className="size-(--chrome-icon)" />
                <span className="truncate">
                  {setting?.name ?? section.label}
                </span>
              </Button>
            </div>
          ))}
          {!visible.length && (
            <p className="text-muted-foreground p-3" role="status">
              No matching settings
            </p>
          )}
        </nav>
      </aside>
      <section
        className="settings-body"
        ref={body}
        key={active.label + revision}
        aria-label={active.label}
      >
        <div className="settings-content">
          <active.Panel />
        </div>
      </section>
    </div>
  );
};
export const SettingsDialog = ({
  open,
  initialSection,
  onOpenChange,
}: {
  initialSection?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { isHome } = useWorkspace();
  const { popup, prompt, actions } = useSettingsWindow();
  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        if (!next && details?.reason === "escape-key") {
          const back = popup.current?.querySelector<HTMLButtonElement>(
            "[data-settings-back]"
          );
          if (back?.offsetWidth) {
            details.cancel();
            back.click();
            return;
          }
        }
        if (next) onOpenChange(true);
        else if (!actions.navigate(() => onOpenChange(false)))
          details?.cancel();
      }}
    >
      <DialogPopup
        ref={popup}
        aria-label="Settings"
        className="settings-surface"
        viewportClassName="settings-viewport"
        bottomStickOnMobile={false}
        showCloseButton
        closeProps={{
          "aria-label": isHome ? "Back to Home" : "Back to editor",
          title: "Close settings (Esc)",
          className: "absolute top-2.5 end-2.5 z-10",
        }}
        onKeyDown={(event) => {
          if (event.defaultPrevented) return;
          if (event.key !== "Escape" && event.key !== "Tab")
            event.stopPropagation();

          const find =
            (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f";
          const slash =
            event.key === "/" &&
            !(
              event.target instanceof HTMLInputElement ||
              event.target instanceof HTMLTextAreaElement
            );
          if (!(find || slash)) return;
          const field =
            (find &&
              event.currentTarget.querySelector<HTMLInputElement>(
                ".settings-body input[type=search]"
              )) ||
            event.currentTarget.querySelector<HTMLInputElement>(
              ".settings-search input"
            );
          if (field?.offsetWidth) {
            event.preventDefault();
            field.focus();
            field.select();
          }
        }}
      >
        <SettingsNavigation.Provider value={actions}>
          <SettingsPage initialSection={initialSection} />
        </SettingsNavigation.Provider>
      </DialogPopup>
      {prompt}
    </Dialog>
  );
};
