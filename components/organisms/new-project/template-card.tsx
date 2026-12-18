import Link from "next/link";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { LINK_MUTED, PRIMARY_BUTTON, SURFACE } from "@/components/atoms/styles";
import { StartDraft } from "./draft-actions";

/** A template on the New project screen: picture, what it is, its levels, and a one-click start. */
export function TemplateCard({ template, href }: { template: ContractTemplate; href: string }) {
  const canStart = process.env.NODE_ENV === "development";
  return (
    <article className={`${SURFACE} flex flex-col overflow-hidden`}>
      <div className="relative aspect-[16/9] shrink-0 overflow-hidden bg-parchment">
        {template.cover && (
          // A plain picture from public/ (as the editor's other thumbnails).
          // eslint-disable-next-line @next/next/no-img-element
          <img src={template.cover} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h2 className="text-sm font-semibold text-ink">{template.name}</h2>
        <p className="line-clamp-2 text-xs leading-relaxed text-ink-48">{template.description}</p>
        <div>
          <h3 className="text-[12px] font-medium text-ink-48">Structure</h3>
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
          {canStart && <StartDraft template={template.id} />}
          <Link href={href} className={canStart ? LINK_MUTED : `${PRIMARY_BUTTON} w-full`}>
            What you&apos;ll need
          </Link>
        </div>
      </div>
    </article>
  );
}
