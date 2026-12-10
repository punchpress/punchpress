import { NewFileDialog } from "@/workspace/new-file-dialog";
import { StudioTitleBar } from "../layouts/studio/studio-title-bar";
import { useDocumentCommands } from "../panels/document-commands/use-document-commands";
import { MissingFontsExportDialog } from "../panels/missing-fonts-export-dialog";
import { UnsavedDocumentDialog } from "../panels/unsaved-document-dialog";

// The standalone app's `TopBar` slot: workspace tabs and the document menu,
// plus the dialogs and shortcuts document commands own.
export const AppTopBar = () => {
  const documentCommands = useDocumentCommands();

  return (
    <>
      <StudioTitleBar documentCommands={documentCommands} />
      <NewFileDialog {...documentCommands.newFileDialogProps} />
      <MissingFontsExportDialog
        {...documentCommands.missingFontsExportDialogProps}
      />
      <UnsavedDocumentDialog {...documentCommands.unsavedDocumentDialogProps} />
    </>
  );
};
