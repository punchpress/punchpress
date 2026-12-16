import type { Page } from "@playwright/test";
import type { CheckRecord } from "./actions";
import type { Checkpoint } from "./recording";

export interface ScenarioContext {
  checkpoint: Checkpoint;
  checks: CheckRecord[];
  page: Page;
}

export interface ScenarioDefinition {
  description: string;
  id: string;
  run: (context: ScenarioContext) => Promise<void>;
}
