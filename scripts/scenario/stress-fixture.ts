import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Editor } from "../../packages/engine/src/index";
import {
  createPunchFileFromNodes,
  type NodeDocument,
} from "../../packages/punch-schema/src/index";
import { createStressDocumentNodes, STRESS_IDS } from "./stress-fixture-scenes";

export const STRESS_FIXTURE_PATH = fileURLToPath(
  new URL(
    "../../apps/web/tests/e2e/fixtures/scenarios/punchpress-stress.design",
    import.meta.url
  )
);

export { createStressDocumentNodes, STRESS_IDS } from "./stress-fixture-scenes";

export const writeStressDesign = async (targetPath = STRESS_FIXTURE_PATH) => {
  const editor = new Editor();
  const contents = createPunchFileFromNodes(
    createStressDocumentNodes() as NodeDocument[]
  );
  editor.document.load(contents);
  editor.document.design.setCover(STRESS_IDS.artboards[0]);
  const bytes = await editor.document.design.save("PunchPress Stress");
  await mkdir(dirname(targetPath), { recursive: true });
  await writeFile(targetPath, bytes);
  editor.dispose();
  return new Uint8Array(bytes);
};
