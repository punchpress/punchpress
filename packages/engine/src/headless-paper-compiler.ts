import paper from "paper/dist/paper-core.js";
import { getActivePaperScope } from "./active-paper-scope";

export const createHeadlessPaperCompiler = () => {
  let scope: any = null;

  const getScope = () => {
    if (scope) {
      return scope;
    }

    scope = new (paper as any).PaperScope();
    scope.setup(new (paper as any).Size(1, 1));
    return scope;
  };

  return {
    run: <Result>(render: (scope: any) => Result) => {
      const previousScope = getActivePaperScope();
      const nextScope = getScope();
      nextScope.activate();
      nextScope.project.clear();

      try {
        return render(nextScope);
      } finally {
        nextScope.project.clear();
        previousScope.activate();
      }
    },
  };
};
