import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export interface NumericDialogSpec {
  defaultValue: number;
  label: string;
  max: number;
  min: number;
  step?: number;
  title: string;
  unit?: string;
}

/**
 * Asks for one number, Photoshop style: Enter applies, Esc cancels, and the
 * value is clamped to the spec's range. Null `spec` closes it.
 */
export const NumericDialog = ({
  onClose,
  onSubmit,
  spec,
}: {
  onClose: () => void;
  onSubmit: (value: number) => void;
  spec: NumericDialogSpec | null;
}) => (
  <Dialog
    modal
    onOpenChange={(open) => {
      if (!open) {
        onClose();
      }
    }}
    open={Boolean(spec)}
  >
    <DialogPopup bottomStickOnMobile={false} className="max-w-xs">
      {spec ? (
        <NumericDialogForm
          key={spec.title}
          onClose={onClose}
          onSubmit={onSubmit}
          spec={spec}
        />
      ) : null}
    </DialogPopup>
  </Dialog>
);

const NumericDialogForm = ({
  onClose,
  onSubmit,
  spec,
}: {
  onClose: () => void;
  onSubmit: (value: number) => void;
  spec: NumericDialogSpec;
}) => {
  const inputId = useId();
  const [text, setText] = useState(String(spec.defaultValue));
  const value = Number.parseFloat(text);
  const isValid = Number.isFinite(value);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isValid) {
      onSubmit(Math.min(spec.max, Math.max(spec.min, value)));
    }
  };

  return (
    <form onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>{spec.title}</DialogTitle>
      </DialogHeader>
      <DialogPanel>
        <label
          className="text-(length:--chrome-text) flex items-center gap-2"
          htmlFor={inputId}
        >
          <span className="shrink-0">{spec.label}</span>
          <Input
            aria-invalid={!isValid}
            autoFocus
            id={inputId}
            max={spec.max}
            min={spec.min}
            onChange={(event) => setText(event.target.value)}
            step={spec.step ?? 1}
            type="number"
            value={text}
          />
          {spec.unit ? (
            <span className="shrink-0 text-muted-foreground">{spec.unit}</span>
          ) : null}
        </label>
      </DialogPanel>
      <DialogFooter>
        <Button onClick={onClose} size="chrome" type="button" variant="ghost">
          Cancel
        </Button>
        <Button disabled={!isValid} size="chrome" type="submit">
          OK
        </Button>
      </DialogFooter>
    </form>
  );
};
