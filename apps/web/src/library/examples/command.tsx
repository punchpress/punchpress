import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  CommandPanel,
} from "@/components/ui/command";
import { useShowToast } from "@/components/ui/toast";

export const Example = () => {
  const items = [
    "Add artboard",
    "Duplicate layer",
    "Flip horizontal",
    "Group selection",
  ];
  const show = useShowToast();
  return (
    <div className="w-72 rounded-lg border bg-card">
      <Command items={items}>
        <CommandInput
          aria-label="Find an action"
          placeholder="Find an action"
        />
        <CommandPanel>
          <CommandEmpty>No actions found</CommandEmpty>
          <CommandList>
            {(item: string) => (
              <CommandItem
                key={item}
                onClick={() => show({ message: item })}
                value={item}
              >
                {item}
              </CommandItem>
            )}
          </CommandList>
        </CommandPanel>
      </Command>
    </div>
  );
};
