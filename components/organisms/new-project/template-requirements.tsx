import { acceptedMime } from "@/lib/draft";
import { labelStyleName } from "@/lib/label-styles";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { SURFACE } from "@/components/atoms/styles";
import { Badge } from "@/components/atoms/badge";

type Field = ContractTemplate["fields"][string][number];
type Asset = ContractTemplate["assets"][number];

const KIND: Record<Field["kind"], string> = {
  category: "choice",
  value: "number",
  text: "text",
  longtext: "text",
  url: "link",
  email: "email",
  tel: "phone",
  color: "colour",
  number: "number",
  select: "choice",
  multi: "choices",
  rows: "label · value rows",
  json: "JSON",
  boolean: "yes / no",
};

const mb = (bytes: number) => `${Math.round(bytes / 1048576)} MB`;
const format = (mime: string) => (mime === "image/svg+xml" ? "SVG" : mime === "model/gltf-binary" ? "GLB" : mime.split("/")[1].toUpperCase());

/** "Required · number · m² · at least 1" */
function fieldNote(f: Field) {
  const parts = [f.required ? "required" : "optional", KIND[f.kind]];
  if (f.unit) parts.push(f.unit);
  if (f.prefix) parts.push(`in ${f.prefix}`);
  if (f.min !== undefined) parts.push(`at least ${f.min}`);
  if (f.max !== undefined) parts.push(`at most ${f.max}`);
  if (f.integer) parts.push("whole number");
  return parts.join(" · ");
}

function assetNote(a: Asset) {
  const parts = [a.required ? "required" : "optional", acceptedMime(a).map(format).join(" / ")];
  if (a.maxBytes) parts.push(`up to ${mb(a.maxBytes)}`);
  if (a.multiple) parts.push("several files");
  if (a.reusable) parts.push("one file can serve several");
  return parts.join(" · ");
}

function Card({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className={`${SURFACE} space-y-3 p-4`}>
      <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
        {title}
        {count !== undefined && <Badge>{count}</Badge>}
      </h2>
      {children}
    </section>
  );
}

function FieldList({ fields }: { fields: Field[] }) {
  return (
    <ul className="space-y-1.5">
      {fields.map((f) => (
        <li key={f.id} className="text-xs">
          <span className="font-medium text-ink">{f.label}</span> <span className="text-ink-48">— {fieldNote(f)}</span>
          {f.options && (
            <span className="mt-1 flex flex-wrap gap-1">
              {f.options.map((o) => (
                <span key={o.value} className="inline-flex items-center gap-1 rounded bg-parchment px-1.5 py-0.5 text-[12px] text-ink-80">
                  {o.color && <span className="size-2 rounded-full" style={{ background: o.color }} />}
                  {o.label}
                </span>
              ))}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Everything a project on this template needs, from its manifest: the
 * project's own data and branding, each level's data, the files to supply
 * (with their upload rules) and the kinds of shared media. What the New
 * project form asks for, as a list.
 */
export function TemplateRequirements({ template }: { template: ContractTemplate }) {
  const sections = new Map<string, Field[]>();
  for (const f of template.project ?? []) sections.set(f.section ?? "Project", [...(sections.get(f.section ?? "Project") ?? []), f]);
  const levelLabel = (type: string) => (type === "project" ? "Project" : (template.levels.find((l) => l.type === type)?.label ?? type));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[...sections].map(([title, fields]) => (
        <Card key={title} title={title} count={fields.length}>
          <FieldList fields={fields} />
        </Card>
      ))}
      {!!template.branding?.length && (
        <Card title="Branding">
          <FieldList fields={template.branding} />
        </Card>
      )}
      <Card title="Hierarchy" count={template.levels.length}>
        <ol className="space-y-3">
          {template.levels.map((l) => (
            <li key={l.type} className="space-y-1">
              <p className="text-xs font-medium text-ink">
                {l.label}
                {l.optional && <span className="font-normal text-ink-48"> · optional</span>}
                <span className="font-normal text-ink-48"> · add as many as needed</span>
              </p>
              {template.fields[l.type]?.length ? <FieldList fields={template.fields[l.type]} /> : <p className="text-[12px] text-ink-48">A name; no other data.</p>}
              {l.labelStyles && <p className="text-[12px] text-ink-48">Label styles (optional): {l.labelStyles.map(labelStyleName).join(", ")}</p>}
            </li>
          ))}
        </ol>
      </Card>
      <Card title="Files to provide" count={template.assets.length}>
        <ul className="space-y-2">
          {template.assets.map((a) => (
            <li key={`${a.level}/${a.id}`} className="text-xs">
              <span className="font-medium text-ink">{a.label}</span> <span className="text-ink-48">· {levelLabel(a.level)}</span>
              <span className="block text-[12px] text-ink-48">{assetNote(a)}</span>
              <span className="block text-[12px] leading-snug text-ink-48">{a.spec}</span>
            </li>
          ))}
        </ul>
      </Card>
      {!!template.resources?.length && (
        <Card title="Shared media" count={template.resources.length}>
          <p className="text-[12px] leading-snug text-ink-48">Made once and given to many units (by type, by building…); a unit can still have its own.</p>
          <ul className="space-y-1.5">
            {template.resources.map((r) => (
              <li key={r.kind} className="text-xs">
                <span className="font-medium text-ink">{r.label}</span>{" "}
                <span className="text-ink-48">— can belong to {r.scopes.map(levelLabel).join(", ").toLowerCase()}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
