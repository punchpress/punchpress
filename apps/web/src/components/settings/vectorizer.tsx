import { useState } from "react";
import { CheckIcon } from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useVectorizerKey } from "@/platform/vectorize/use-vectorizer-key";
import { SettingsHeader } from "./settings-header";

const keyFormat = /^pp_[\w-]{43}$/;
export const KeyField = ({
  configured,
  onChange,
}: {
  configured: boolean;
  onChange: (value: boolean) => void;
}) => {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (value: string | null) => {
    if (value !== null && !keyFormat.test(value)) {
      setError("Enter a PunchPress key starting with pp_.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (!(await window.electron?.vectorizer.save(value)))
        throw new Error("Secure storage unavailable");
      onChange(value !== null);
      setKey("");
    } catch {
      setError(
        "Couldn’t update secure storage. Check your keychain and retry."
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-2" data-setting="vectorizer-key">
      <div className="flex items-center justify-between gap-2">
        <h3>API key</h3>
        {configured && (
          <span
            role="status"
            className="text-muted-foreground flex items-center gap-1"
          >
            <CheckIcon className="size-3" />
            Saved on this Mac
          </span>
        )}
      </div>
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void save(key.trim());
        }}
      >
        <Input
          aria-label="Vectorizer API key"
          className="min-w-0 flex-1"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={configured ? "Enter a replacement key" : "Paste API key"}
          value={key}
          onChange={(event) => {
            setKey(event.target.value);
            setError("");
          }}
        />
        <Button type="submit" disabled={!key.trim() || busy}>
          {configured ? "Replace" : "Save"}
        </Button>
        {configured && (
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => save(null)}
          >
            Remove
          </Button>
        )}
      </form>
      {error && (
        <p role="alert" className="text-destructive-foreground">
          {error}
        </p>
      )}
    </div>
  );
};

export const VectorizerSettings = () => {
  const { configured, setConfigured } = useVectorizerKey();
  return (
    <>
      <SettingsHeader title="Vectorizer" />
      <div className="space-y-4 p-(--dialog-pad)">
        <p className="text-muted-foreground">
          Turn an image into editable paths. Choosing Trace image sends the
          visible crop to api.punchpress.app. Previews and recoloring stay on
          your Mac.
        </p>
        {configured !== undefined && (
          <KeyField configured={configured} onChange={setConfigured} />
        )}
        <p className="text-muted-foreground">
          Your key is encrypted on this Mac and stays out of design files.
        </p>
      </div>
    </>
  );
};
