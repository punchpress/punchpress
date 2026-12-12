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
      <p className="text-muted-foreground px-1 text-(length:--chrome-text-sm)">
        {hint}
      </p>
      <SettingsGroup.Root>
        <SettingsGroup.Row className="py-2.5">
          <pre className="text-foreground min-w-0 flex-1 font-mono text-(length:--chrome-text-sm) leading-5 break-words whitespace-pre-wrap select-text">
            {text}
          </pre>
          <CopyButton label={copyLabel} text={text} />
        </SettingsGroup.Row>
      </SettingsGroup.Root>
    </div>
  );
};
