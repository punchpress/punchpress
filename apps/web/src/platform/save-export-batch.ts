export type ExportFile =
  | { blob: Blob; fileName: string }
  | { fileName: string; getBlob: () => Promise<Blob> };

const resolveBlob = (file: ExportFile) =>
  "blob" in file ? Promise.resolve(file.blob) : file.getBlob();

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
  const targets: Array<{ file: ExportFile; handle: FileSystemFileHandle }> = [];
  for (const file of files) {
    const name = await getUnusedExportName(directory, file.fileName);
    const handle = await directory.getFileHandle(name, { create: true });
    targets.push({ file, handle });
  }
  await Promise.all(
    targets.map(async ({ file, handle }) => {
      const blob = await resolveBlob(file);
      await blob.stream().pipeTo(await handle.createWritable());
    })
  );
};

const downloadExports = async (files: readonly ExportFile[]) => {
  const resolved = await Promise.all(
    files.map(async (file) => ({
      blob: await resolveBlob(file),
      fileName: file.fileName,
    }))
  );
  for (const { blob, fileName } of resolved) {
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
    const directory = await desktopFiles.chooseExportDirectory(
      files.map(({ fileName }) => fileName)
    );
    if (!directory) {
      return false;
    }

    return desktopFiles.writeExportBatch({
      directory,
      files: await Promise.all(
        files.map(async (file) => ({
          contents: await (await resolveBlob(file)).arrayBuffer(),
          fileName: file.fileName,
        }))
      ),
    });
  }

  if (typeof window.showDirectoryPicker !== "function") {
    await downloadExports(files);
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
