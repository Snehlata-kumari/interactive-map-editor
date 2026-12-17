import Link from "next/link";
import { FEATURES, type ContractTemplate } from "@/lib/templates/manifest";
import { PRIMARY_BUTTON, SURFACE } from "@/components/atoms/styles";
import { Badge } from "@/components/atoms/badge";

/** A template on the New project screen: picture, what it is, its levels and features. */
export function TemplateCard({ template, href }: { template: ContractTemplate; href: string }) {
  const features = template.features.map((f) => FEATURES[f].label);
  return (
    <article className={`${SURFACE} flex flex-col overflow-hidden`}>
      <div className="aspect-[16/9] bg-parchment">
        {template.cover && (
          // A plain picture from public/ (as the editor's other thumbnails).
          // eslint-disable-next-line @next/next/no-img-element
          <img src={template.cover} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">{template.name}</h2>
          <Badge>v{template.version}</Badge>
        </div>
        <p className="line-clamp-4 text-xs leading-relaxed text-ink-48">{template.description}</p>
        <div>
          <h3 className="text-[11px] font-medium text-ink-48">Hierarchy</h3>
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
        <div>
          <h3 className="text-[11px] font-medium text-ink-48">Features</h3>
          <ul className="mt-1 flex flex-wrap gap-1">
            {features.map((f) => (
              <li key={f} className="rounded bg-parchment px-1.5 py-0.5 text-[11px] text-ink-80">
                {f}
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-auto pt-1">
          <Link href={href} className={`${PRIMARY_BUTTON} w-full`}>
            Use this template
          </Link>
        </div>
      </div>
    </article>
  );
}
