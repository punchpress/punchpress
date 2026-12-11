import { SearchIcon as Search } from "@/components/icons/navigation";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";

export const Example = () => (
  <div className="grid w-56 gap-3">
    <InputGroup>
      <InputGroupAddon>
        <Search size={14} />
      </InputGroupAddon>
      <InputGroupInput aria-label="Search layers" placeholder="Search layers" />
    </InputGroup>
    <InputGroup>
      <InputGroupAddon>W</InputGroupAddon>
      <InputGroupInput aria-label="Width" defaultValue="4500" />
      <InputGroupAddon>px</InputGroupAddon>
    </InputGroup>
  </div>
);
