import { EditIcon, PlusIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import { HomeIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { Tab, TabClose, TabIconTrigger, TabTrigger } from "@/components/ui/tab";
import { useWorkspace } from "./use-workspace";
import { HOME_TAB_ID } from "./workspace-tab-helpers";

export const WorkspaceTabs = ({
  onCloseTab,
  onNewFile,
}: {
  onCloseTab: (tabId: string) => void;
  onNewFile: () => void;
}) => {
  const workspace = useWorkspace();
  const scratchpadTab =
    workspace.tabs.find((tab) => tab.kind === "scratchpad") ||
    workspace.tabs[0];
  const fileTabs = workspace.tabs.filter((tab) => tab.id !== scratchpadTab?.id);

  return (
    <div className="flex h-full min-w-0 flex-1 gap-0.5" data-workspace-tabs="">
      <div className="no-drag flex shrink-0">
        <Tab active={workspace.isHome} size="icon">
          <TabIconTrigger
            label="Home"
            onSelect={() => workspace.focusTab(HOME_TAB_ID)}
          >
            <Icon color="currentColor" icon={HomeIcon} strokeWidth={1.75} />
          </TabIconTrigger>
        </Tab>
      </div>
      {scratchpadTab && !workspace.isHome ? (
        <div className="no-drag flex shrink-0">
          <Tab active={scratchpadTab.isActive} size="icon">
            <TabIconTrigger
              label={scratchpadTab.title}
              onSelect={() => workspace.focusTab(scratchpadTab.id)}
            >
              <Icon color="currentColor" icon={EditIcon} strokeWidth={1.75} />
            </TabIconTrigger>
          </Tab>
        </div>
      ) : null}

      <div className="no-drag flex min-w-0 gap-1 overflow-x-auto px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {fileTabs.map((tab) => (
          <Tab active={tab.isActive} dirty={tab.isDirty} key={tab.id}>
            <TabTrigger onSelect={() => workspace.focusTab(tab.id)}>
              {tab.title}
            </TabTrigger>
            {tab.isClosable ? (
              <TabClose
                label={`Close ${tab.title}`}
                onClose={() => onCloseTab(tab.id)}
              />
            ) : null}
          </Tab>
        ))}
      </div>

      <div className="flex shrink-0 items-center">
        <Button
          aria-label={workspace.isHome ? "New tab" : "New file"}
          className="no-drag"
          onClick={onNewFile}
          size="icon-chrome"
          variant="tab"
        >
          <PlusIcon />
        </Button>
      </div>
    </div>
  );
};
