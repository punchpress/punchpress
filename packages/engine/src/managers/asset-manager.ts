import type { AssetRecord, PunchStore } from "@punchpress/punch-schema";

// tldraw `TLAssetStore`: hosts persist and resolve asset bytes. Without one,
// the built-in store keeps data URLs in memory (tldraw's
// `inlineBase64AssetStore`) and `.punch` packages carry the bytes.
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

  // Synchronous for rendering: a host `resolve` that returns a promise
  // shows nothing until it settles, then re-projects.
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

  // New pixels arrive as data URLs; a host store uploads them and the asset
  // points at the returned URL. Ignored by history, and skipped if the asset
  // changed while uploading.
  async upload(asset: AssetRecord) {
    const original = asset.props.src;

    if (!(this.assetStore && original?.startsWith("data:"))) {
      return;
    }

    try {
      const blob = await (await fetch(original)).blob();
      const { meta, src } = await this.assetStore.upload(asset, blob);
      const current = this.store.get<AssetRecord>(asset.id);

      if (current?.props.src !== original) {
        return;
      }

      this.writeWithoutHistory(() => {
        this.store.put([
          {
            ...current,
            meta: { ...current.meta, ...meta },
            props: { ...current.props, fileSize: blob.size, src },
          },
        ]);
      });
    } catch (error) {
      console.error(`Failed to upload asset ${asset.id}`, error);
    }
  }
}
