import type { ReactNode } from "react";
import { CommandIcon, ShiftIcon } from "@/components/icons/system";

const ShortcutToken = ({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) => {
  return (
    <span
      aria-label={label}
      className="inline-flex min-w-[0.7rem] items-center justify-center"
      role="img"
    >
      {children}
    </span>
  );
};

export const renderMenuShortcut = (shortcut: string) => {
  const tokenCounts = new Map<string, number>();

  return Array.from(shortcut).map((token) => {
    if (token === " ") {
      return null;
    }

    const occurrence = tokenCounts.get(token) ?? 0;
    tokenCounts.set(token, occurrence + 1);
    const key = `${token}-${occurrence}`;

    if (token === "⇧") {
      return (
        <ShortcutToken key={key} label="Shift">
          <ShiftIcon className="size-(--chrome-text-sm) stroke-[2.2]" />
        </ShortcutToken>
      );
    }

    if (token === "⌘") {
      return (
        <ShortcutToken key={key} label="Command">
          <CommandIcon className="size-(--chrome-text-sm) stroke-[2.1]" />
        </ShortcutToken>
      );
    }

    return (
      <span
        className="inline-flex min-w-[0.6rem] items-center justify-center font-medium font-sans uppercase"
        key={key}
      >
        {token}
      </span>
    );
  });
};
