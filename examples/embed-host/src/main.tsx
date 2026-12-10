import { useState } from "react";
import { createRoot } from "react-dom/client";
import "./host.css";

const loadEditors = () => import("./editors");

type EditorsModule = Awaited<ReturnType<typeof loadEditors>>;

const Host = () => {
  const [editors, setEditors] = useState<EditorsModule | null>(null);

  return (
    <main>
      <h1>Embed host</h1>
      <p>
        <input aria-label="Host input" placeholder="Host input" />
        <button type="button">Host button</button>
      </p>
      <button
        disabled={editors !== null}
        onClick={() => loadEditors().then(setEditors)}
        type="button"
      >
        Mount editors
      </button>
      {editors ? <editors.Editors /> : null}
    </main>
  );
};

const root = document.getElementById("root");

if (root) {
  createRoot(root).render(<Host />);
}
