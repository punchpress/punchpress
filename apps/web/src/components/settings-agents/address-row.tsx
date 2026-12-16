import { CopyButton } from "./copy-button";

export const AddressRow = ({ url }: { url: string }) => {
  return (
    <div className="ms-auto flex min-w-0 items-center gap-3 max-sm:w-full max-sm:justify-between">
      <span
        className="text-muted-foreground min-w-0 truncate font-mono text-(length:--chrome-text-sm) select-all"
        title={url}
      >
        {url}
      </span>
      <CopyButton label="Copy server address" text={url} />
    </div>
  );
};
