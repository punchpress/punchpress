import type { ReactNode } from "react";
import { PlusIcon } from "@/components/icons/editing";
import { LoadingIcon } from "@/components/icons/status";
import { cn } from "@/lib/utils";
import {
  type Asset,
  getPreferredAssetFormat,
} from "@/platform/assets/magnific-assets";

export const AssetPanelEmpty = ({
  children,
  icon,
}: {
  children: ReactNode;
  icon: ReactNode;
}) => {
  return (
    <div className="text-muted-foreground grid min-h-80 place-items-center text-center text-(length:--chrome-text)">
      <div className="flex max-w-72 flex-col items-center gap-2">
        <div className="text-foreground">{icon}</div>
        <p className="m-0 text-pretty">{children}</p>
      </div>
    </div>
  );
};

export const AssetCard = ({
  asset,
  importing,
  onAdd,
}: {
  asset: Asset;
  importing: boolean;
  onAdd: () => void;
}) => {
  const format = getPreferredAssetFormat(asset);
  const previewUrl = asset.image?.source?.url;
  const canAdd = Boolean(format);
  let title = "Unsupported asset";

  if (canAdd) {
    title = "Add to canvas";
  }

  return (
    <button
      className="group focus-visible:ring-ring relative min-w-0 rounded-(--surface-radius) outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
      disabled={importing || !format}
      onClick={onAdd}
      title={title}
      type="button"
    >
      <div className="bg-muted/70 group-hover:outline-ring grid aspect-square w-full place-items-center overflow-hidden rounded-(--surface-radius) outline-1 -outline-offset-1 outline-black/5">
        {previewUrl ? (
          <img
            alt=""
            className="h-full w-full object-contain"
            height={160}
            loading="lazy"
            src={previewUrl}
            width={160}
          />
        ) : (
          <span aria-hidden="true" />
        )}
      </div>
      {format ? (
        <span className="bg-background/90 text-foreground absolute top-1.5 right-1.5 rounded-(--chrome-radius) px-1.5 py-0.5 text-(length:--section-title-text) font-medium tracking-(--section-title-tracking) uppercase shadow-sm">
          {format}
        </span>
      ) : null}
      <span
        className={cn(
          "absolute inset-x-1.5 bottom-1.5 flex h-(--menu-item-height) translate-y-1 items-center justify-center gap-1.5 rounded-(--chrome-radius) px-(--menu-item-px) text-(length:--chrome-text) font-medium opacity-0 shadow-sm group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 group-disabled:hidden",
          canAdd
            ? "bg-primary text-primary-foreground"
            : "bg-background/92 text-muted-foreground"
        )}
      >
        <PlusIcon className="size-(--chrome-icon)" />
        Add
      </span>
      {importing ? (
        <div className="bg-background/72 absolute inset-0 grid place-items-center rounded-(--surface-radius)">
          <LoadingIcon className="size-(--chrome-icon) animate-spin" />
        </div>
      ) : null}
    </button>
  );
};
