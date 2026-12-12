import type { AssetRecord, PunchStore } from "@punchpress/punch-schema";

export interface PunchAssetStore {
  remove?: (assetIds: string[]) => Promise<void>;
  resolve?: (
    asset: AssetRecord,
    context: { shouldResolveToOriginal: boolean }
  ) => Promise<string | null> | string | null;
  upload: (
    asset: AssetRecord,
    file: Blob,
    signal?: AbortSignal
  ) => Promise<{ meta?: Record<string, unknown>; src: string }>;
}

export class AssetManager {
  private readonly assetStore: PunchAssetStore | null;
  private readonly onResolved: () => void;
  private readonly resolved = new Map<string, string | null>();
  private readonly store: PunchStore;
  private readonly writeWithoutHistory: (write: () => void) => void;

  constructor({
    assetStore = null,
    onResolved,
    store,
    writeWithoutHistory,
  }: {
    assetStore?: PunchAssetStore | null;
    onResolved: () => void;
    store: PunchStore;
    writeWithoutHistory: (write: () => void) => void;
  }) {
    this.assetStore = assetStore;
    this.onResolved = onResolved;
    this.store = store;
    this.writeWithoutHistory = writeWithoutHistory;
  }

  getSrc(asset: AssetRecord): string | null {
    if (!this.assetStore?.resolve) {
      return asset.props.src;
    }

    const key = `${asset.id}|${asset.props.src}`;

    if (this.resolved.has(key)) {
      return this.resolved.get(key) ?? null;
    }

    const result = this.assetStore.resolve(asset, {
      shouldResolveToOriginal: false,
    });

    if (!(result instanceof Promise)) {
      this.resolved.set(key, result);
      return result;
    }

    this.resolved.set(key, null);
    result.then(
      (src) => {
        this.resolved.set(key, src);
        this.onResolved();
      },
      (error) => {
        console.error(`Failed to resolve asset ${asset.id}`, error);
      }
    );
    return null;
  }

  async upload(asset: AssetRecord) {
    try {
      const uploaded = await this.uploadPixels(asset);
      const current = this.store.get<AssetRecord>(asset.id);

      if (uploaded === asset || current?.props.src !== asset.props.src) {
        return;
      }

      this.writeWithoutHistory(() => {
        this.store.put([
          {
            ...current,
            meta: { ...current.meta, ...uploaded.meta },
            props: {
              ...current.props,
              fileSize: uploaded.props.fileSize,
              src: uploaded.props.src,
            },
          },
        ]);
      });
    } catch (error) {
      console.error(`Failed to upload asset ${asset.id}`, error);
    }
  }

  async uploadPixels(asset: AssetRecord): Promise<AssetRecord> {
    const original = asset.props.src;

    if (!(this.assetStore && original?.startsWith("data:"))) {
      return asset;
    }

    const blob = await (await fetch(original)).blob();
    const { meta, src } = await this.assetStore.upload(asset, blob);

    return {
      ...asset,
      meta: { ...asset.meta, ...meta },
      props: { ...asset.props, fileSize: blob.size, src },
    };
  }
}
