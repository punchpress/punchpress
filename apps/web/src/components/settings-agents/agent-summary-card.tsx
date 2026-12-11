import type { Glyph } from "@/components/icons/icon";

import { AgentTile } from "./agent-tile";
import { SettingsGroup } from "./settings-group";

export const AgentSummaryCard = ({
  connectedTitle,
  icon,
  name,
  status,
}: {
  connectedTitle?: string;
  icon: Glyph;
  name: string;
  status: string;
}) => {
  return (
    <SettingsGroup.Root>
      <SettingsGroup.Row className="py-3">
        <AgentTile icon={icon} />
        <SettingsGroup.Text
          detail={
            <span className="flex items-center gap-1.5" title={connectedTitle}>
              {connectedTitle ? <SettingsGroup.StatusDot /> : null}
              {status}
            </span>
          }
          title={<span className="font-semibold">{name}</span>}
        />
      </SettingsGroup.Row>
    </SettingsGroup.Root>
  );
};
