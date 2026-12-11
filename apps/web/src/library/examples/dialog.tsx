import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Example = () => (
  <Dialog>
    <Button render={<DialogTrigger />}>Open dialog</Button>
    <DialogPopup variant="prompt">
      <DialogHeader>
        <DialogTitle>Discard changes?</DialogTitle>
        <DialogDescription>
          This sample leaves your documents untouched.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter variant="bare">
        <Button render={<DialogClose />} variant="outline">
          Cancel
        </Button>
        <Button render={<DialogClose />} variant="destructive-soft">
          Discard
        </Button>
      </DialogFooter>
    </DialogPopup>
  </Dialog>
);
