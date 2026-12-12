import { useRef, useState } from "react";
import { PlusIcon as Plus } from "@/components/icons/editing";
import { HomeIcon as Home } from "@/components/icons/navigation";
import { Tab, TabClose, TabIconTrigger, TabTrigger } from "@/components/ui/tab";

export const Example = () => {
  const counter = useRef(1);
  const [active, setActive] = useState("Peachy");
  const [tabs, setTabs] = useState(["Peachy", "Berry edition"]);
  return (
    <div className="flex max-w-full items-center gap-1 overflow-x-auto p-1 [scrollbar-width:none]">
      <Tab active={active === "Home"} size="icon">
        <TabIconTrigger label="Home" onSelect={() => setActive("Home")}>
          <Home />
        </TabIconTrigger>
      </Tab>
      {tabs.map((name: string) => (
        <Tab
          active={active === name}
          dirty={name === "Berry edition"}
          key={name}
        >
          <TabTrigger onSelect={() => setActive(name)}>{name}</TabTrigger>
          <TabClose
            label={`Close ${name}`}
            onClose={() => {
              setTabs(tabs.filter((x: string) => x !== name));
              if (active === name) {
                setActive("Home");
              }
            }}
          />
        </Tab>
      ))}
      <Tab active={false} size="icon">
        <TabIconTrigger
          label="New tab"
          onSelect={() => {
            const name = `Untitled ${counter.current++}`;
            setTabs([...tabs, name]);
            setActive(name);
          }}
        >
          <Plus />
        </TabIconTrigger>
      </Tab>
    </div>
  );
};
