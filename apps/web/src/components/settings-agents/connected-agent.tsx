import { AddressRow } from "./address-row";
import { SettingsGroup } from "./settings-group";

export function ConnectedAgent({
  clients,
  url,
}: {
  clients: string[];
  url: string;
}) {
  return (
    <div className="space-y-2">
      <h3>Connection</h3>
      <SettingsGroup.Root>
        <SettingsGroup.Row>
          <span className="flex items-center gap-1.5">
            <SettingsGroup.StatusDot />
            Connected
          </span>
          <span
            className="text-muted-foreground ms-auto truncate"
            title={clients.join(", ")}
          >
            {clients.join(", ")}
          </span>
        </SettingsGroup.Row>
        <SettingsGroup.Row className="flex-wrap">
          <span>MCP server</span>
          <AddressRow url={url} />
        </SettingsGroup.Row>
      </SettingsGroup.Root>
    </div>
  );
}
