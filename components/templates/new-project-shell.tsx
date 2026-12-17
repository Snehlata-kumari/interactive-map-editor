import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { HINT } from "@/components/atoms/styles";

/** Page shell of the New project screens: back link, title, what to do, content. */
export function NewProjectShell({ title, intro, back = { href: "/editor", label: "Back to the editor" }, children }: {
  title: string;
  intro?: React.ReactNode;
  back?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-dvh bg-canvas">
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <header className="space-y-2">
          <Link href={back.href} className="inline-flex items-center gap-1 text-xs font-medium text-ink-48 hover:text-ink">
            <ArrowLeft className="size-3.5" aria-hidden />
            {back.label}
          </Link>
          <h1 className="text-xl font-semibold text-ink">{title}</h1>
          {intro && <p className={`${HINT} max-w-2xl text-xs`}>{intro}</p>}
        </header>
        {children}
      </div>
    </main>
  );
}
