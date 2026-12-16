import type { ShowToastOptions } from "@/components/ui/toast";
import { normalizeOpenedDocumentInput } from "./document-command-helpers";
import type {
  DocumentCommandsWorkspace,
  DocumentOpenResolution,
  OpenedDocumentAssets,
} from "./document-command-types";
import { type DocumentCommand, formatFontList } from "./document-command-utils";

const LEADING_DOT_SLASH_RE = /^\.\//;

type ShowToast = (options: ShowToastOptions) => void;

const showMissingFontWarning = (
  showToast: ShowToast,
  resolution?: DocumentOpenResolution | null
) => {
  if (!resolution?.missingFonts || resolution.missingFonts.length === 0) {
    return;
  }

  const fontList = formatFontList(resolution.missingFonts);
  const message =
    resolution.catalogState === "ready"
      ? `${fontList} is not installed. Saved fonts are unchanged; choose a replacement in Text properties if needed.`
      : `Saved font${resolution.missingFonts.length === 1 ? "" : "s"} ${fontList} could not be checked. Text uses a temporary preview until local fonts are available.`;

  showToast({
    message,
    type: "warning",
  });
};

export const showDocumentOpenNotices = ({
  handleActionError,
  openedDocument,
  resolution,
  showToast,
}: {
  handleActionError: (command: DocumentCommand, error: unknown) => void;
  openedDocument?: OpenedDocumentAssets | null;
  resolution?: DocumentOpenResolution | null;
  showToast: ShowToast;
}) => {
  showMissingFontWarning(showToast, resolution);

  if ((resolution?.externalVisualEdits?.length ?? 0) > 0) {
    const count = resolution?.externalVisualEdits?.length ?? 0;
    showToast({
      message: `Preserved external vector edits on ${count} layer${count === 1 ? "" : "s"}.`,
      type: "info",
    });
  }

  if (resolution?.shadowRecovery && resolution?.editor) {
    const recoveryEditor = resolution.editor;
    const shadowRecovery = resolution.shadowRecovery;
    showToast({
      actionProps: {
        children: "Recover",
        onClick: () => {
          recoveryEditor.document
            .restoreShadowRecoverySnapshot(
              shadowRecovery,
              resolution.strippedSvgSource || "",
              openedDocument?.assets
                ? (relativePath: string) =>
                    openedDocument.assets?.[
                      relativePath.replace(LEADING_DOT_SLASH_RE, "")
                    ] ?? null
                : undefined
            )
            .then(() => {
              showToast({
                message: "Recovered editable PunchPress layers.",
                type: "success",
              });
            })
            .catch((error) => {
              handleActionError("open", error);
            });
        },
      },
      message:
        "External edits stripped PunchPress metadata from this SVG. Recover editable layers?",
      priority: "high",
      type: "warning",
    });
  }
};

export const finishOpenedDocumentFlow = async ({
  handleActionError,
  onRefreshRecentDocuments,
  rawOpenedDocument,
  showToast,
  workspace,
}: {
  handleActionError: (command: DocumentCommand, error: unknown) => void;
  onRefreshRecentDocuments: () => Promise<void>;
  rawOpenedDocument: unknown;
  showToast: ShowToast;
  workspace: DocumentCommandsWorkspace;
}) => {
  const openedDocument = normalizeOpenedDocumentInput(rawOpenedDocument);

  if (!openedDocument) {
    return;
  }

  if (openedDocument.kind === "image") {
    await workspace.openImageTab(openedDocument);
    return;
  }

  if (openedDocument.kind === "multi-file") {
    const resolution = await workspace.openMultiFileTab(openedDocument);
    showDocumentOpenNotices({
      handleActionError,
      openedDocument,
      resolution,
      showToast,
    });
    return;
  }

  if (openedDocument.kind === "folder") {
    try {
      const resolution = await workspace.openFolderTab(openedDocument);
      if (resolution?.empty) {
        showToast({
          message: `No SVG, PNG, or JPG files found in "${resolution.folderName}".`,
          type: "info",
        });
        return;
      }
      showDocumentOpenNotices({
        handleActionError,
        openedDocument,
        resolution,
        showToast,
      });
    } finally {
      void onRefreshRecentDocuments().catch((error) => {
        console.error(error);
      });
    }
    return;
  }

  try {
    const resolution = await workspace.openDocumentTab(openedDocument);
    showDocumentOpenNotices({
      handleActionError,
      openedDocument,
      resolution,
      showToast,
    });
  } finally {
    void onRefreshRecentDocuments().catch((error) => {
      console.error(error);
    });
  }
};
