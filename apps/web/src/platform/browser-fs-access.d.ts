declare module "browser-fs-access" {
  export interface FileWithHandle extends File {
    handle?: FileSystemFileHandle;
  }

  export interface FileOpenOptions {
    description?: string;
    excludeAcceptAllOption?: boolean;
    extensions?: string[];
    id?: string;
    mimeTypes?: string[];
    multiple?: boolean;
  }

  export interface FileSaveOptions {
    description?: string;
    excludeAcceptAllOption?: boolean;
    extensions?: string[];
    fileName?: string;
    id?: string;
    mimeTypes?: string[];
  }

  export function fileOpen(
    options?: FileOpenOptions & { multiple: true }
  ): Promise<FileWithHandle[]>;
  export function fileOpen(
    options?: FileOpenOptions & { multiple?: false }
  ): Promise<FileWithHandle>;
  export function fileSave(
    blob: Blob | Promise<Blob>,
    options?: FileSaveOptions,
    existingHandle?: FileSystemFileHandle | null
  ): Promise<FileSystemFileHandle | null>;
}
