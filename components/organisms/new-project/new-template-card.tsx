import Link from "next/link";
import { LayoutTemplate } from "lucide-react";
import { BUTTON } from "@/components/atoms/styles";

/** The separate way in: register a new kind of project, not a project. */
export function NewTemplateCard({ href }: { href: string }) {
  return (
    <article className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-hairline-strong p-6 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-surface text-ink-48">
        <LayoutTemplate className="size-5" aria-hidden />
      </span>
      <h2 className="text-sm font-semibold text-ink">Create new template</h2>
      <p className="max-w-xs text-xs leading-relaxed text-ink-48">
        A new kind of project for the POC site: its levels, the data and files it needs, its shared media. Not a project: projects are made from templates.
      </p>
      <Link href={href} className={BUTTON}>
        Create template
      </Link>
    </article>
  );
}
