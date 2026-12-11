import { OpenExternalIcon as ArrowUpRight } from "@/components/icons/navigation";

import { useStudioPanels } from "@/components/layouts/studio/studio-panels";
import { catalog } from "./catalog";
import { Preview, Sample } from "./preview";

const featured = [
  "header",
  "tool-dock",
  "color-picker",
  "inspector",
  "effect-sample",
  "layers",
  "tab",
  "color-picker-field",
  "scrub-slider",
];
export const Overview = ({ dark }: { dark: boolean }) => (
  <>
    <div className="crumb">Overview</div>
    <h1>UI Library</h1>
    <p className="intro">
      Explore {catalog.length} live examples. Changes stay in this preview.
    </p>
    <Preview dark={dark} fixture="text">
      <Showcase />
    </Preview>
  </>
);
const Showcase = () => {
  const panels = useStudioPanels();
  return (
    <div className="showcase">
      {featured
        .filter(
          (slug) =>
            (slug !== "layers" || panels?.layers) &&
            (slug !== "inspector" || panels?.inspector)
        )
        .map((slug) => (
          <section data-feature={slug} key={slug}>
            <a href={`#${slug}`}>
              {catalog.find((item) => item.slug === slug)?.title}
              <ArrowUpRight size={14} />
            </a>
            <div className="demo-frame">
              <div className="demo">
                <Sample slug={slug} />
              </div>
            </div>
          </section>
        ))}
    </div>
  );
};
