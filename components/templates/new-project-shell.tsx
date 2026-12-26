import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapBackdrop } from "@/components/atoms/map-backdrop";
import { HINT } from "@/components/atoms/styles";

/** Page shell of the New project screens: back link, title, what to do, content. */
export function NewProjectShell({ title, intro, back = { href: "/editor", label: "Back to the editor" }, wide, narrow, children }: {
  title: string;
  intro?: React.ReactNode;
  back?: { href: string; label: string };
  /** The full width (the form with its side list). */
  wide?: boolean;
  /** Settings: a narrow column; its forms are on cards. */
  narrow?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="apple-ui min-h-dvh bg-canvas">
      {/* Fainter here: the lists are what is read. */}
      {narrow && <MapBackdrop className="fixed inset-0 opacity-30" />}
      <div className={`relative mx-auto space-y-6 px-6 py-8 ${wide ? "max-w-7xl" : narrow ? "max-w-2xl" : "max-w-6xl"}`}>
        <header className="space-y-2">
          <Link href={back.href} className="inline-flex items-center gap-1 text-xs font-medium text-ink-48 hover:text-ink">
            <ArrowLeft className="size-3.5" aria-hidden />
            {back.label}
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {intro && <p className={`${HINT} max-w-2xl text-md`}>{intro}</p>}
        </header>
        {children}
      </div>
    </main>
  );
}
