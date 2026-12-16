import { EditIcon, PlusIcon } from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import { Tab, TabClose, TabTrigger } from "@/components/ui/tab";
import { useTabPreview } from "@/editor-react/use-tab-preview";
import { useTabShortcuts } from "./use-tab-shortcuts";
import { useWorkspace } from "./use-workspace";
import type { WorkspaceTabSummary } from "./workspace-types";
import "./workspace-tabs.css";

const FilePreview = ({ tab }: { tab: WorkspaceTabSummary }) => {
  const { ref, preview } = useTabPreview(tab.editor);
  return (
    <span className="tab-artwork" ref={ref}>
      {preview ? (
        <img
          src={preview.src}
          alt=""
          draggable={false}
          data-light-ink={preview.dark}
        />
      ) : (
        <span
          aria-hidden="true"
          className="before:content-[attr(data-initials)]"
          data-initials={[...tab.title].slice(0, 2).join("").toUpperCase()}
        />
      )}
    </span>
  );
};

export const WorkspaceTabs = ({
  onCloseTab,
  onNewFile,
}: {
  onCloseTab: (tabId: string) => void;
  onNewFile: () => void;
}) => {
  const workspace = useWorkspace();
  useTabShortcuts(onCloseTab);
  const tabs = workspace.tabs.filter(
    (tab) => tab.isActive || tab.kind !== "scratchpad"
  );
  return (
    <div
      className="flex h-full min-w-0 flex-1 items-center gap-0.5"
      data-workspace-tabs=""
    >
      {tabs.length > 0 && (
        <div className="tab-previews flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {tabs.map((tab) => (
            <Tab key={tab.id} active={tab.isActive} dirty={tab.isDirty}>
              <TabTrigger
                label={tab.title}
                onSelect={() => workspace.focusTab(tab.id)}
              >
                {tab.kind === "scratchpad" ? (
                  <span className="tab-artwork">
                    <EditIcon className="size-4" />
                  </span>
                ) : (
                  <FilePreview tab={tab} />
                )}
              </TabTrigger>
              {tab.isClosable && (
                <TabClose
                  label={`Close ${tab.title}`}
                  onClose={() => onCloseTab(tab.id)}
                />
              )}
            </Tab>
          ))}
        </div>
      )}
      <Button
        aria-label={workspace.isHome ? "New tab" : "New file"}
        className="no-drag tab-add"
        onClick={onNewFile}
        size="icon-chrome"
        variant="tab"
      >
        <PlusIcon />
      </Button>
    </div>
  );
};
