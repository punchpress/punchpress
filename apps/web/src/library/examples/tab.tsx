import { useRef, useState } from "react";
import { PlusIcon } from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import { Tab, TabClose, TabTrigger } from "@/components/ui/tab";
import "@/workspace/workspace-tabs.css";

export const Example = () => {
  const [active, setActive] = useState("Peachy");
  const [tabs, setTabs] = useState(["Peachy", "Berry edition", "Poster"]);
  const nextId = useRef(1);
  const add = () => {
    const name = `Untitled ${nextId.current++}`;
    setTabs([...tabs, name]);
    setActive(name);
  };
  return (
    <div
      className="flex h-12 max-w-full items-center gap-1 px-1"
      data-workspace-tabs=""
    >
      <div className="tab-previews flex min-w-0 items-center gap-1.5 overflow-x-auto">
        {tabs.map((name) => (
          <Tab
            key={name}
            active={name === active}
            dirty={name === "Berry edition"}
          >
            <TabTrigger label={name} onSelect={() => setActive(name)}>
              <span className="tab-artwork">
                {name.slice(0, 2).toUpperCase()}
              </span>
            </TabTrigger>
            <TabClose
              label={`Close ${name}`}
              onClose={() => {
                const next = tabs.filter((tab) => tab !== name);
                setTabs(next);
                if (active === name) setActive(next[0] ?? "");
              }}
            />
          </Tab>
        ))}
      </div>
      <Button
        aria-label="New tab"
        className="tab-add"
        onClick={add}
        size="icon-chrome"
        variant="tab"
      >
        <PlusIcon />
      </Button>
    </div>
  );
};
