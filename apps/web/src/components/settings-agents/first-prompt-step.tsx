import { CopyButton } from "./copy-button";
import { SettingsGroup } from "./settings-group";
import { SetupStep } from "./setup-step";

const FIRST_PROMPTS = [
  "Design a sticker that says ‘hello’ in Punch Press",
  "Make a retro t-shirt graphic in Punch Press",
  "Export the open design as a PNG from Punch Press",
];

export const FirstPromptStep = () => {
  return (
    <SetupStep isDone={false} number={3} title="Run your first prompt">
      <SettingsGroup.Root>
        {FIRST_PROMPTS.map((prompt) => (
          <SettingsGroup.Row key={prompt}>
            <SettingsGroup.Text title={`“${prompt}”`} />
            <CopyButton label="Copy prompt" text={prompt} />
          </SettingsGroup.Row>
        ))}
      </SettingsGroup.Root>
    </SetupStep>
  );
};
