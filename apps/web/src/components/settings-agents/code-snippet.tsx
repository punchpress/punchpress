import type { ReactNode } from "react";
import { CopyButton } from "./copy-button";
import { SettingsGroup } from "./settings-group";

export const CodeSnippet = ({
  copyLabel,
  hint,
  text,
}: {
  copyLabel: string;
  hint: ReactNode;
  text: string;
}) => {
  return (
    <div className="space-y-2">
      <p className="text-(length:--chrome-text-sm) px-1 text-muted-foreground">
        {hint}
      </p>
      <SettingsGroup.Root>
        <SettingsGroup.Row className="py-2.5">
          <pre className="text-(length:--chrome-text-sm) min-w-0 flex-1 select-text whitespace-pre-wrap break-words font-mono text-foreground leading-5">
            {text}
          </pre>
          <CopyButton label={copyLabel} text={text} />
        </SettingsGroup.Row>
      </SettingsGroup.Root>
    </div>
  );
};
