import { CodeSnippet } from "./code-snippet";
import { FirstPromptStep } from "./first-prompt-step";
import { SetupStep } from "./setup-step";

export const OtherAgentsView = ({ url }: { url: string }) => (
  <div className="space-y-4">
    <SetupStep
      isDone={false}
      number={1}
      title="Add Punch Press as an MCP server"
    >
      <CodeSnippet
        copyLabel="Copy config snippet"
        hint="For an agent that lists its servers under “mcpServers”:"
        text={formatServerSnippet(url)}
      />
    </SetupStep>
    <FirstPromptStep />
  </div>
);

const formatServerSnippet = (url: string) => {
  return `"punchpress": ${JSON.stringify({ url }, null, 2)}`;
};
