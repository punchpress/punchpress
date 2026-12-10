import {
  type OptionControlGroup,
  useChromeProps,
  useSelectionOptions,
  useToolOptions,
} from "@punchpress/react";
import { OptionField } from "./option-field";

// Generic controls rendered from the active tool's and the selection's
// option schemas. The two never show at once.
export const HostPanel = () => {
  const toolOptions = useToolOptions();
  const selectionOptions = useSelectionOptions();
  const groups = [
    ...(toolOptions ? [toolOptions] : []),
    ...selectionOptions,
  ];

  return (
    <aside {...useChromeProps()} aria-label="Host panel" className="host-panel">
      {groups.length === 0 ? <p>Nothing selected</p> : null}
      {groups.map((group) => (
        <OptionGroupFields group={group} key={group.id} />
      ))}
    </aside>
  );
};

const OptionGroupFields = ({ group }: { group: OptionControlGroup }) => {
  return (
    <fieldset>
      <legend>{group.label}</legend>
      {group.options
        .filter((option) => !option.spec.advanced)
        .map((option) => (
          <OptionField key={option.spec.id} option={option} />
        ))}
    </fieldset>
  );
};
