import { Kbd, KbdGroup } from "@/components/ui/kbd";

export const Example = () => (
  <div className="grid w-56 gap-3">
    {[
      ["Undo", "⌘", "Z"],
      ["Redo", "⇧", "⌘", "Z"],
      ["Export", "⌘", "E"],
    ].map(([name, ...keys]) => (
      <div className="flex justify-between" key={name}>
        {name}
        <KbdGroup>
          {keys.map((k) => (
            <Kbd key={k}>{k}</Kbd>
          ))}
        </KbdGroup>
      </div>
    ))}
  </div>
);
