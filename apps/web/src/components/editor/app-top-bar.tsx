import { WorkspaceHome } from "@/workspace/home/workspace-home";
import { NewFileDialog } from "@/workspace/new-file-dialog";
import { useWorkspace } from "@/workspace/use-workspace";
import { ExportDialog } from "../export/export-dialog";
import { StudioTitleBar } from "../layouts/studio/studio-title-bar";
import { useDocumentCommands } from "../panels/document-commands/use-document-commands";
import { MissingFontsExportDialog } from "../panels/missing-fonts-export-dialog";
import { UnsavedDocumentDialog } from "../panels/unsaved-document-dialog";

export const AppTopBar = () => {
  const { isHome } = useWorkspace();
  const documentCommands = useDocumentCommands();

  return (
    <>
      {isHome ? (
        <WorkspaceHome commands={documentCommands} />
      ) : (
        <StudioTitleBar documentCommands={documentCommands} />
      )}
      {documentCommands.exportRequest.ids && (
        <ExportDialog
          ids={documentCommands.exportRequest.ids}
          onClose={documentCommands.exportRequest.close}
        />
      )}
      <NewFileDialog {...documentCommands.newFileDialogProps} />
      <MissingFontsExportDialog
        {...documentCommands.missingFontsExportDialogProps}
      />
      <UnsavedDocumentDialog {...documentCommands.unsavedDocumentDialogProps} />
    </>
  );
};
