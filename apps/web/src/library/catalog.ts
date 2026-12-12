import { inspectorCatalog } from "./catalog-inspector";
import { primitiveCatalog } from "./catalog-primitives";
import { workspaceCatalog } from "./catalog-workspace";

export const catalog = [
  ...primitiveCatalog,
  ...workspaceCatalog,
  ...inspectorCatalog,
];
