import { AppearanceItem } from "./appearance-item";
import { AppearanceListSection } from "./appearance-list";
import { AppearanceOpacityField } from "./appearance-opacity-field";
import { AppearancePaintFields } from "./appearance-paint-fields";
import { AppearanceRoot } from "./appearance-root";
import {
  AppearanceStrokeStyleFields,
  AppearanceStrokeWidthField,
} from "./appearance-stroke-fields";

const Appearance = {
  Item: AppearanceItem,
  List: AppearanceListSection,
  Opacity: AppearanceOpacityField,
  PaintFields: AppearancePaintFields,
  Root: AppearanceRoot,
  StrokeStyleFields: AppearanceStrokeStyleFields,
  StrokeWidth: AppearanceStrokeWidthField,
};

export const AppearancePanel = () => {
  return (
    <>
      <Appearance.Opacity />
      <Appearance.Root>
        <Appearance.List list="fills">
          {(layerId) => (
            <Appearance.Item
              details={<Appearance.PaintFields layerId={layerId} />}
              key={layerId}
              layerId={layerId}
            />
          )}
        </Appearance.List>
        <Appearance.List list="strokes">
          {(layerId) => (
            <Appearance.Item
              details={
                <>
                  <Appearance.PaintFields layerId={layerId} />
                  <Appearance.StrokeStyleFields layerId={layerId} />
                </>
              }
              key={layerId}
              layerId={layerId}
            >
              <Appearance.StrokeWidth layerId={layerId} />
            </Appearance.Item>
          )}
        </Appearance.List>
      </Appearance.Root>
    </>
  );
};
