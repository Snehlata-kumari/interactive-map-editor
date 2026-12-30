"use client";

import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        })
      }
      className="cursor-pointer rounded border border-on-fill/15 px-2 py-0.5 text-xs text-on-fill/80 hover:bg-on-fill/10 hover:text-on-fill"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
