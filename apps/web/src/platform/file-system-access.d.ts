interface FileSystemPermissionDescriptor {
  mode?: "read" | "readwrite";
}

interface SaveFilePickerAcceptType {
  accept: Record<string, string[]>;
  description?: string;
}

interface SaveFilePickerOptions {
  excludeAcceptAllOption?: boolean;
  id?: string;
  startIn?: FileSystemHandle | string;
  suggestedName?: string;
  types?: SaveFilePickerAcceptType[];
}

declare global {
  interface FileSystemFileHandle {
    queryPermission(
      descriptor?: FileSystemPermissionDescriptor
    ): Promise<PermissionState>;
    requestPermission(
      descriptor?: FileSystemPermissionDescriptor
    ): Promise<PermissionState>;
  }

  interface Window {
    showSaveFilePicker(
      options?: SaveFilePickerOptions
    ): Promise<FileSystemFileHandle>;
  }
}

export {};
