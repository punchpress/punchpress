import { type FormEvent, useId, useState } from "react";
import {
  Dialog,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogPromptActions,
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
    <DialogPopup
      bottomStickOnMobile={false}
      className="max-w-xs"
      showCloseButton={false}
      variant="prompt"
    >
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
    <form className="flex min-h-0 flex-col" onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>{spec.title}</DialogTitle>
      </DialogHeader>
      <DialogPanel>
        <label className="flex items-center gap-2" htmlFor={inputId}>
          <span className="shrink-0">{spec.label}:</span>
          <Input
            aria-invalid={!isValid}
            autoFocus
            id={inputId}
            max={spec.max}
            min={spec.min}
            onChange={(event) => setText(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            step={spec.step ?? 1}
            type="number"
            value={text}
          />
          {spec.unit ? (
            <span aria-hidden="true" className="shrink-0 text-muted-foreground">
              {spec.unit}
            </span>
          ) : null}
        </label>
      </DialogPanel>
      <DialogPromptActions disabled={!isValid} onCancel={onClose} />
    </form>
  );
};
