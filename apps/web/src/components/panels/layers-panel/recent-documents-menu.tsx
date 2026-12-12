import { FolderOpenIcon } from "@/components/icons/documents";
import {
  MenuItem,
  MenuSeparator,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
} from "@/components/ui/menu";
import type { PunchRecentDocument } from "@/platform/web-document-files";
import { getRecentDocumentSecondaryLabel } from "./recent-documents";

interface RecentDocumentsMenuProps {
  clearRecentDocumentsSafely: () => void;
  duplicateRecentDocumentNames: ReadonlySet<string>;
  openRecentDocumentSafely: (recentDocument: PunchRecentDocument) => void;
  recentDocuments: PunchRecentDocument[];
}

export const RecentDocumentsMenu = ({
  clearRecentDocumentsSafely,
  duplicateRecentDocumentNames,
  openRecentDocumentSafely,
  recentDocuments,
}: RecentDocumentsMenuProps) => {
  if (recentDocuments.length === 0) {
    return (
      <MenuItem disabled>
        <FolderOpenIcon />
        Open Recent
      </MenuItem>
    );
  }

  return (
    <MenuSub>
      <MenuSubTrigger>
        <FolderOpenIcon />
        Open Recent
      </MenuSubTrigger>
      <MenuSubPopup>
        {recentDocuments
          .map((recentDocument) => {
            const secondaryLabel = getRecentDocumentSecondaryLabel(
              recentDocument,
              duplicateRecentDocumentNames
            );

            return (
              <MenuItem
                key={recentDocument.id}
                onClick={() => {
                  openRecentDocumentSafely(recentDocument);
                }}
                title={recentDocument.filePath || undefined}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">
                    {recentDocument.fileName}
                  </span>
                  {secondaryLabel ? (
                    <span className="text-muted-foreground block truncate text-(length:--chrome-text-sm)">
                      {secondaryLabel}
                    </span>
                  ) : null}
                </span>
              </MenuItem>
            );
          })
          .concat([
            <MenuSeparator key="recent-documents-separator" />,
            <MenuItem
              key="clear-recent-documents"
              onClick={() => {
                clearRecentDocumentsSafely();
              }}
            >
              Clear Recent
            </MenuItem>,
          ])}
      </MenuSubPopup>
    </MenuSub>
  );
};
