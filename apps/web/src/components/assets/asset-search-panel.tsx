import { type ReactNode, useCallback, useRef, useState } from "react";
import { ImagesIcon } from "@/components/icons/documents";
import { PlusIcon } from "@/components/icons/editing";
import { SearchIcon } from "@/components/icons/navigation";
import { LoadingIcon } from "@/components/icons/status";
import { cn } from "@/lib/utils";
import {
  type Asset,
  getPreferredAssetFormat,
  importAsset,
  searchAssets,
} from "@/platform/assets/magnific-assets";
import { Button } from "../ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "../ui/input-group";
import { ScrollArea } from "../ui/scroll-area";
import { useShowToast } from "../ui/toast";

export const getAssetTitle = (asset: Asset) => {
  return asset.title || `Asset #${asset.id}`;
};

export const AssetSearchPanel = ({
  onAddAsset,
  onAdded,
}: {
  onAddAsset: (
    asset: Asset,
    importedAsset: Awaited<ReturnType<typeof importAsset>>
  ) => Promise<void> | void;
  onAdded?: () => void;
}) => {
  const showToast = useShowToast();
  const [term, setTerm] = useState("");
  const [submittedTerm, setSubmittedTerm] = useState("");
  const [page, setPage] = useState(1);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [importingAssetId, setImportingAssetId] = useState<string | null>(null);
  const [status, setStatus] = useState("Search assets.");
  const searchVersionRef = useRef(0);
  // Scroll events can fire twice before React re-renders `loading`; the ref
  // keeps one page request in flight.
  const loadingRef = useRef(false);
  const updateLoading = useCallback((nextLoading: boolean) => {
    loadingRef.current = nextLoading;
    setLoading(nextLoading);
  }, []);

  const hasMoreResults = page < lastPage;

  const runSearch = useCallback(
    async (query: string, nextPage: number, searchVersion: number) => {
      const isFirstPage = nextPage === 1;

      updateLoading(true);
      setStatus(isFirstPage ? "Searching assets..." : "Loading more assets...");

      try {
        const result = await searchAssets(query, nextPage);

        if (searchVersion !== searchVersionRef.current) {
          return;
        }

        const nextCurrentPage = result.meta?.current_page || nextPage;

        setAssets((currentAssets) => {
          return mergeAssetResults(currentAssets, result.data, isFirstPage);
        });
        setPage(nextCurrentPage);
        setLastPage(result.meta?.last_page || nextPage);
        setStatus(getSearchStatus(result.data.length > 0));
      } catch (error) {
        if (searchVersion !== searchVersionRef.current) {
          return;
        }

        if (isFirstPage) {
          setAssets([]);
        }

        setStatus(error instanceof Error ? error.message : "Search failed.");
      } finally {
        if (searchVersion === searchVersionRef.current) {
          updateLoading(false);
        }
      }
    },
    [updateLoading]
  );

  const submitSearch = useCallback(() => {
    const query = term.trim();
    const searchVersion = searchVersionRef.current + 1;

    searchVersionRef.current = searchVersion;
    setSubmittedTerm(query);
    setAssets([]);
    setPage(1);
    setLastPage(1);

    if (!query) {
      updateLoading(false);
      setStatus("Enter a search term.");
      return;
    }

    runSearch(query, 1, searchVersion);
  }, [runSearch, term, updateLoading]);

  const addAsset = useCallback(
    async (asset: Asset) => {
      const format = getPreferredAssetFormat(asset);

      if (!format) {
        setStatus("This result has no supported download.");
        return;
      }

      setImportingAssetId(String(asset.id));
      setStatus(`Adding ${format.toUpperCase()} asset...`);

      try {
        const importedAsset = await importAsset(asset.id, format);
        await onAddAsset(asset, importedAsset);
        showToast({
          message: `Added ${getAssetTitle(asset)}`,
          type: "success",
        });
        setStatus(`Added ${getAssetTitle(asset)}.`);
        onAdded?.();
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Import failed.";
        setStatus(message);
        showToast({
          message: `Asset import failed: ${message}`,
          priority: "high",
          type: "error",
        });
      } finally {
        setImportingAssetId(null);
      }
    },
    [onAddAsset, onAdded, showToast]
  );

  const loadMoreAssets = useCallback(() => {
    if (loadingRef.current || !hasMoreResults || !submittedTerm) {
      return;
    }

    runSearch(submittedTerm, page + 1, searchVersionRef.current);
  }, [hasMoreResults, page, runSearch, submittedTerm]);

  const handleResultsScroll = useCallback(
    (event) => {
      const viewport = event.currentTarget;
      const remaining =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;

      if (remaining < 360) {
        loadMoreAssets();
      }
    },
    [loadMoreAssets]
  );

  let resultsContent: ReactNode = null;

  if (loading && assets.length === 0) {
    resultsContent = (
      <AssetPanelEmpty icon={<LoadingIcon className="animate-spin" />}>
        Searching assets
      </AssetPanelEmpty>
    );
  } else if (assets.length === 0) {
    resultsContent = (
      <AssetPanelEmpty icon={<ImagesIcon />}>{status}</AssetPanelEmpty>
    );
  } else {
    resultsContent = (
      <>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(144px,1fr))] gap-2">
          {assets.map((asset) => (
            <AssetCard
              asset={asset}
              importing={importingAssetId === String(asset.id)}
              key={asset.id}
              onAdd={() => addAsset(asset)}
            />
          ))}
        </div>
        {loading || hasMoreResults ? (
          <div className="text-(length:--chrome-text-sm) flex h-12 items-center justify-center gap-1.5 text-muted-foreground">
            {loading ? (
              <>
                <LoadingIcon className="size-(--chrome-icon) animate-spin" />
                Loading more
              </>
            ) : (
              "Scroll for more"
            )}
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background text-foreground">
      <form
        className="flex shrink-0 items-center gap-2 border-border border-b p-2"
        onSubmit={(event) => {
          event.preventDefault();
          submitSearch();
        }}
      >
        <InputGroup className="flex-1">
          <InputGroupAddon>
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            aria-label="Search assets"
            autoFocus
            name="asset-search"
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search assets"
            type="search"
            value={term}
          />
        </InputGroup>
        <Button disabled={loading} size="chrome" type="submit">
          {loading ? <LoadingIcon className="animate-spin" /> : <SearchIcon />}
          Search
        </Button>
      </form>

      <ScrollArea
        className="min-h-0 flex-1"
        onViewportScroll={handleResultsScroll}
        scrollbarGutter
      >
        <div className="p-(--popover-pad)">{resultsContent}</div>
      </ScrollArea>
    </div>
  );
};

const getSearchStatus = (hasResults: boolean) => {
  return hasResults ? "Search complete." : "No results.";
};

const mergeAssetResults = (
  currentAssets: Asset[],
  nextAssets: Asset[],
  replace: boolean
) => {
  if (replace) {
    return nextAssets;
  }

  const currentAssetIds = new Set(
    currentAssets.map((asset) => String(asset.id))
  );
  const newAssets = nextAssets.filter((asset) => {
    return !currentAssetIds.has(String(asset.id));
  });

  return [...currentAssets, ...newAssets];
};

const AssetPanelEmpty = ({ children, icon }) => {
  return (
    <div className="text-(length:--chrome-text) grid min-h-80 place-items-center text-center text-muted-foreground">
      <div className="flex max-w-72 flex-col items-center gap-2">
        <div className="text-foreground">{icon}</div>
        <p className="m-0 text-pretty">{children}</p>
      </div>
    </div>
  );
};

const AssetCard = ({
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
      className="group relative min-w-0 rounded-(--surface-radius) outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
      disabled={importing || !format}
      onClick={onAdd}
      title={title}
      type="button"
    >
      <div className="grid aspect-square w-full place-items-center overflow-hidden rounded-(--surface-radius) bg-muted/70 outline-1 outline-black/5 -outline-offset-1 group-hover:outline-ring">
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
        <span className="text-(length:--section-title-text) absolute top-1.5 right-1.5 rounded-(--chrome-radius) bg-background/90 px-1.5 py-0.5 font-medium text-foreground uppercase tracking-(--section-title-tracking) shadow-sm">
          {format}
        </span>
      ) : null}
      <span
        className={cn(
          "text-(length:--chrome-text) absolute inset-x-1.5 bottom-1.5 flex h-(--menu-item-height) translate-y-1 items-center justify-center gap-1.5 rounded-(--chrome-radius) px-(--menu-item-px) font-medium opacity-0 shadow-sm group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 group-disabled:hidden",
          canAdd
            ? "bg-primary text-primary-foreground"
            : "bg-background/92 text-muted-foreground"
        )}
      >
        <PlusIcon className="size-(--chrome-icon)" />
        Add
      </span>
      {importing ? (
        <div className="absolute inset-0 grid place-items-center rounded-(--surface-radius) bg-background/72">
          <LoadingIcon className="size-(--chrome-icon) animate-spin" />
        </div>
      ) : null}
    </button>
  );
};
