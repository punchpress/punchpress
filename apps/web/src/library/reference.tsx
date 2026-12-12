import { useEffect, useState } from "react";
import { RectangleIcon as Square } from "@/components/canvas/tool-glyphs";
import {
  CheckIcon as Check,
  DuplicateIcon as Copy,
  ResetIcon as RefreshCcw,
} from "@/components/icons/editing";
import {
  ArrowLeftIcon as ArrowLeft,
  ArrowRightIcon as ArrowRight,
  FitIcon as Scan,
} from "@/components/icons/navigation";
import { CodeIcon as CodeXml } from "@/components/icons/system";
import { Button } from "@/components/ui/button";
import { catalog } from "./catalog";
import { Preview, Sample } from "./preview";

const examples = import.meta.glob<string>("./examples/*.tsx", {
  query: "?raw",
  import: "default",
});
const components = import.meta.glob<string>(
  [
    "../components/**/*.tsx",
    "../workspace/new-file-dialog.tsx",
    "../styles/*.css",
    "../sound/*.tsx",
  ],
  { query: "?raw", import: "default" }
);

export type Entry = (typeof catalog)[number];

export const Reference = ({ entry, dark }: { entry: Entry; dark: boolean }) => {
  const [revision, reset] = useState(0);
  const [small, resize] = useState(false);
  const [mode, setMode] = useState("Preview");
  const index = catalog.indexOf(entry);
  const { title, slug, group, description, path } = entry;
  const source = path.startsWith("../") ? path.slice(3) : `components/${path}`;
  const file = source.endsWith(".css") ? source : `${source}.tsx`;
  return (
    <>
      <div className="crumb">
        <a href="#overview">Library</a>
        <span>/</span>
        {group}
      </div>
      <h1>{title}</h1>
      <p className="intro">{description}</p>
      <div className="example-actions">
        {["Preview", "Example", "Source"].map((name) => (
          <button
            aria-pressed={mode === name}
            key={name}
            onClick={() => setMode(name)}
            type="button"
          >
            {name}
          </button>
        ))}
        {mode === "Preview" && (
          <div className="ml-auto flex gap-1">
            <Button
              aria-label="Toggle preview width"
              aria-pressed={small}
              onClick={() => resize(!small)}
              size="icon-toolbar"
              title={small ? "Full width" : "Preview at 360px"}
              variant="ghost"
            >
              {small ? <Scan /> : <Square />}
            </Button>
            <Button
              aria-label="Reset preview"
              onClick={() => reset(revision + 1)}
              size="icon-toolbar"
              title="Reset preview"
              variant="ghost"
            >
              <RefreshCcw />
            </Button>
          </div>
        )}
      </div>
      <div className="demo-frame" hidden={mode !== "Preview"}>
        <Preview dark={dark} fixture={entry.fixture} key={revision}>
          <div className="demo" data-narrow={small} data-preview={slug}>
            <Sample slug={slug} />
          </div>
        </Preview>
      </div>
      {mode !== "Preview" && (
        <CodeBlock
          key={mode}
          load={
            mode === "Example"
              ? examples[`./examples/${slug}.tsx`]
              : components[`../${file}`]
          }
          name={mode === "Example" ? `${slug}.tsx` : `src/${file}`}
        />
      )}
      <div className="source-location">
        <CodeXml size={15} /> <code>@/{source}</code>
        <CopyButton text={`@/${source}`} />
      </div>
      <nav aria-label="Adjacent components" className="adjacent">
        {index > 0 && (
          <a href={`#${catalog[index - 1].slug}`}>
            <ArrowLeft size={15} />
            {catalog[index - 1].title}
          </a>
        )}
        {index + 1 < catalog.length && (
          <a className="ml-auto" href={`#${catalog[index + 1].slug}`}>
            {catalog[index + 1].title}
            <ArrowRight size={15} />
          </a>
        )}
      </nav>
    </>
  );
};

const CodeBlock = ({
  load,
  name,
}: {
  load: () => Promise<string>;
  name: string;
}) => {
  const [code, setCode] = useState("");
  useEffect(() => {
    let current = true;
    void load().then((value) => {
      if (current) {
        setCode(value);
      }
    });
    return () => {
      current = false;
    };
  }, [load]);
  return (
    <div className="code-block">
      <div className="source-location">
        {name}
        <CopyButton text={code} />
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
};

const CopyButton = ({ text }: { text: string }) => {
  const [label, setLabel] = useState("Copy");
  useEffect(() => {
    if (label === "Copy") {
      return;
    }
    const timeout = setTimeout(() => setLabel("Copy"), 1800);
    return () => clearTimeout(timeout);
  }, [label]);
  return (
    <Button
      className="ml-auto"
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setLabel("Copied");
        } catch {
          setLabel("Select manually");
        }
      }}
      size="chrome"
      variant="ghost"
    >
      {label === "Copied" ? <Check /> : <Copy />}
      {label}
    </Button>
  );
};
