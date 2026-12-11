import { StudioHeader } from "@/components/layouts/studio/studio-title-bar";
import { LayersMainMenu } from "@/components/panels/layers-panel/layers-main-menu";
import { useShowToast } from "@/components/ui/toast";
import { Example as Tabs } from "./tab";

export const Example = () => {
  const show = useShowToast();
  const action = (name: string) =>
    show({ message: `${name} · Library preview` });
  return (
    <div className="w-full overflow-x-auto">
      <div className="relative h-10 min-w-[650px] [--desktop-chrome-height:40px] [--desktop-drag-left-inset:0px]">
        <StudioHeader onExport={() => action("Export")}>
          <LayersMainMenu
            onOpenSettings={() => action("Settings")}
            runDocumentCommandSafely={action}
          />
          <div className="min-w-0 flex-1">
            <Tabs />
          </div>
        </StudioHeader>
      </div>
    </div>
  );
};
