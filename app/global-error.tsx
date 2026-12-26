"use client";

import { PRIMARY_BUTTON, SURFACE } from "@/components/atoms/styles";
import "./globals.css";

/** Last resort: the root layout itself failed. Replaces the whole document, so
 *  it brings the stylesheet itself. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <main className="flex min-h-screen items-center justify-center p-4">
          <div role="alert" className={`${SURFACE} max-w-100 p-6 text-center`}>
            <h1 className="mb-1 text-sm font-semibold">Something went wrong</h1>
            <p className="mb-4 text-xs text-ink-48">{error.message || "An unexpected error occurred."}</p>
            <button type="button" onClick={retry} className={PRIMARY_BUTTON}>
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
