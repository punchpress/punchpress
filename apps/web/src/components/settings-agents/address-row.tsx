import { CopyButton } from "./copy-button";
import { SettingsGroup } from "./settings-group";

export const AddressRow = ({ url }: { url: string }) => {
  return (
    <SettingsGroup.Row>
      <span className="text-foreground flex-1 text-(length:--chrome-text)">
        Address
      </span>
      <span
        className="text-muted-foreground min-w-0 truncate font-mono text-(length:--chrome-text) select-all"
        title={url}
      >
        {url}
      </span>
      <CopyButton label="Copy server address" text={url} />
    </SettingsGroup.Row>
  );
};
