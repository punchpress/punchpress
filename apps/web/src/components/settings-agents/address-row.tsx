import { CopyButton } from "./copy-button";
import { SettingsGroup } from "./settings-group";

export const AddressRow = ({ url }: { url: string }) => {
  return (
    <SettingsGroup.Row>
      <span className="text-(length:--chrome-text) flex-1 text-foreground">
        Address
      </span>
      <span
        className="text-(length:--chrome-text) min-w-0 select-all truncate font-mono text-muted-foreground"
        title={url}
      >
        {url}
      </span>
      <CopyButton label="Copy server address" text={url} />
    </SettingsGroup.Row>
  );
};
