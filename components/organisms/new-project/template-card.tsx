import Link from "next/link";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { LINK_MUTED, SURFACE } from "@/components/atoms/styles";
import { StartDraft } from "./draft-actions";

/** A template on the New project screen: picture, what it is, its levels, and a one-click start. */
export function TemplateCard({ template, href }: { template: ContractTemplate; href: string }) {
  return (
    <article className={`${SURFACE} flex flex-col overflow-hidden`}>
      {/* A background, so a cover left out of the deployed site (.vercelignore) shows as plain, not broken. */}
      <div className="aspect-[16/9] shrink-0 bg-parchment bg-cover bg-center" style={template.cover ? { backgroundImage: `url("${template.cover}")` } : undefined} />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h2 className="text-sm font-semibold text-ink">{template.name}</h2>
        <p className="line-clamp-2 text-xs leading-relaxed text-ink-48">{template.description}</p>
        <div>
          <h3 className="text-xs font-medium text-ink-48">Structure</h3>
          <p className="mt-0.5 text-xs text-ink">
            {template.levels.map((l, i) => (
              <span key={l.type}>
                {i > 0 && <span className="text-ink-48"> › </span>}
                {l.label}
                {l.optional && <span className="text-ink-48"> (optional)</span>}
              </span>
            ))}
          </p>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          <StartDraft template={template} />
          <Link href={href} className={LINK_MUTED}>
            What you&apos;ll need
          </Link>
        </div>
      </div>
    </article>
  );
}
