interface ExportFile {
  blob: Blob;
  fileName: string;
}

const getUnusedExportName = async (
  directory: FileSystemDirectoryHandle,
  fileName: string
) => {
  const dot = fileName.lastIndexOf(".");
  const baseName = dot > 0 ? fileName.slice(0, dot) : fileName;
  const extension = dot > 0 ? fileName.slice(dot) : "";
  let candidate = fileName;

  for (let version = 2; ; version += 1) {
    try {
      await directory.getFileHandle(candidate);
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotFoundError") {
        return candidate;
      }
      if (!(
        error instanceof DOMException && error.name === "TypeMismatchError"
      )) {
        throw error;
      }
    }
    candidate = `${baseName} (${version})${extension}`;
  }
};

const writeBrowserExports = async (
  directory: FileSystemDirectoryHandle,
  files: readonly ExportFile[]
) => {
  for (const { blob, fileName } of files) {
    const name = await getUnusedExportName(directory, fileName);
    const handle = await directory.getFileHandle(name, { create: true });
    await blob.stream().pipeTo(await handle.createWritable());
  }
};

const downloadExports = (files: readonly ExportFile[]) => {
  for (const { blob, fileName } of files) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
};

export const saveExportBatch = async (
  files: readonly ExportFile[]
): Promise<boolean | "downloads"> => {
  const desktopFiles = window.electron?.documentFiles;
  if (desktopFiles) {
    return desktopFiles.saveExportBatch(
      await Promise.all(
        files.map(async ({ blob, fileName }) => ({
          contents: await blob.arrayBuffer(),
          fileName,
        }))
      )
    );
  }

  if (typeof window.showDirectoryPicker !== "function") {
    downloadExports(files);
    return "downloads";
  }

  let directory: FileSystemDirectoryHandle;
  try {
    directory = await window.showDirectoryPicker({ mode: "readwrite" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return false;
    }
    throw error;
  }

  if (navigator.locks) {
    await navigator.locks.request("punchpress-export-batch", () =>
      writeBrowserExports(directory, files)
    );
  } else {
    await writeBrowserExports(directory, files);
  }
  return true;
};
