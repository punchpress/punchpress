import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export const Example = () => (
  <Field className="w-60" validationMode="onBlur">
    <FieldLabel>Layer name</FieldLabel>
    <FieldControl
      defaultValue="Peachy"
      render={<Input nativeInput />}
      required
    />
    <FieldDescription>Shown in the Layers panel.</FieldDescription>
    <FieldError match="valueMissing">Enter a layer name.</FieldError>
  </Field>
);
