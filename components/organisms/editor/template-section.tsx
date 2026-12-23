"use client";

import { acceptedMime } from "@/lib/draft";
import { useDeferredValue, useMemo } from "react";
import { toContract } from "@/lib/contract-adapter";
import { checkProject, gaps, issueTarget, outlineLevels, templateOf } from "@/lib/template-data";
import { useStoredContract, useTemplates } from "@/lib/use-templates";
import type { ContractProject } from "@/contract/schema.ts";
import type { Project } from "@/lib/types";
import { validateAgainstTemplate, type ContractTemplate } from "@/lib/templates/manifest";
import { HINT, LABEL, LINK } from "@/components/atoms/styles";
import { Badge } from "@/components/atoms/badge";
import { LabelTip } from "@/components/molecules/label-tip";
import { Section } from "@/components/molecules/section";
import { Select } from "@/components/molecules/select";

interface Props {
  project: Project;
  onChange: (project: Project) => void;
  /** Show an outline (or a scene, without `shape`) the checks point at. */
  onShow: (scene: string, shape?: string) => void;
}

/**
 * Project tab, for projects in the POC site's format: the template the project
 * is built on, what it asks for, and the checks. Everything shown comes from
 * the template's manifest (templates/<id>/template.json); nothing here knows
 * a template by name.
 */
export function TemplateSection({ project, onChange, onShow }: Props) {
  const templates = useTemplates();
  const stored = useStoredContract();
  if (!project.contract) return null;
  const template = templateOf(project, templates ?? []);
  const named = project.contract.template;
  return (
    <>
      <Section title="Template" action={template && <Badge>{template.version}</Badge>}>
        <TemplatePicker project={project} templates={templates} base={stored.base} onChange={onChange} />
        {named && !template && templates && (
          <p className={`${HINT} text-danger`}>
            Built on “{named.id}” {named.version}, which isn’t in templates/ (run npm run contract:sync).
          </p>
        )}
        {template && <TemplateSummary project={project} template={template} />}
      </Section>
      {template && template.assets.length > 0 && (
        <Section title="Files to ask the client for" defaultOpen={false} action={<Badge>{template.assets.length}</Badge>}>
          <ul className="space-y-2">
            {template.assets.map((a) => (
              <li key={`${a.level}/${a.id}`} className="text-xs">
                <span className="font-medium text-ink">{a.label}</span>{" "}
                <span className="text-ink-48">
                  · {template.levels.find((l) => l.type === a.level)?.label ?? a.level}
                  {a.required ? "" : " · optional"}
                </span>
                <span className={`block ${HINT}`}>
                  {a.spec} ({acceptedMime(a).map((m) => m.split("/")[1].toUpperCase().replace("SVG+XML", "SVG")).join(", ")})
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title="Checks" defaultOpen={false}>
        {stored.loading ? <p className={HINT}>Reading the stored file…</p> : <Checks project={project} template={template} base={stored.base} onShow={onShow} />}
      </Section>
    </>
  );
}

function TemplatePicker({ project, templates, base, onChange }: { project: Project; templates: ContractTemplate[] | undefined; base?: ContractProject; onChange: (p: Project) => void }) {
  const current = project.contract?.template?.id ?? "";
  // With none picked yet, how well each template fits (template problems on this project).
  const fit = useMemo(() => {
    if (current || !templates?.length) return undefined;
    const contract = toContract(project, base);
    return new Map(templates.map((t) => [t.id, validateAgainstTemplate(contract, t).filter((i) => i.severity === "error").length]));
  }, [current, templates, project, base]);
  const best = fit && [...fit.entries()].sort((a, b) => a[1] - b[1])[0]?.[0];
  return (
    <label className="block space-y-1">
      <LabelTip label="Built on" help="The template this project follows. It decides which levels, details and media each outline asks for." />
      <Select
        value={current}
        disabled={!templates}
        placeholder={templates ? "Select…" : "Loading…"}
        onChange={(id) => {
          const t = templates?.find((x) => x.id === id);
          onChange({ ...project, contract: { ...project.contract, template: t ? { id: t.id, version: t.version } : undefined } });
        }}
        options={[
          { value: "", label: "— no template —" },
          ...(templates ?? []).map((t) => ({
            value: t.id,
            label: `${t.name}${fit ? ` — ${fit.get(t.id) ? `${fit.get(t.id)} problem${fit.get(t.id)! > 1 ? "s" : ""}` : "fits"}${t.id === best ? " (best)" : ""}` : ""}`,
          })),
        ]}
      />
    </label>
  );
}

function TemplateSummary({ project, template }: { project: Project; template: ContractTemplate }) {
  const entities = Object.values(project.contract?.entities ?? {});
  const resources = Object.values(project.contract?.resources ?? {});
  const count = <T,>(list: T[], key: (x: T) => string) => list.reduce((m, x) => m.set(key(x), (m.get(key(x)) ?? 0) + 1), new Map<string, number>());
  const byType = count(entities, (e) => e.type);
  const byKind = count(resources, (r) => r.kind);
  return (
    <div className="space-y-2.5">
      <p className={HINT}>{template.description}</p>
      <div>
        <LabelTip label="Levels" help="The steps from the whole site down to one unit. Each level is a picture with outlines that open the next." />
        <ol className="mt-1 space-y-1">
          {template.levels.map((l) => {
            const fields = template.fields[l.type] ?? [];
            const slots = template.slots[l.type] ?? [];
            return (
              <li key={l.type} className="text-xs">
                <span className="font-medium text-ink">{l.label}</span>
                {l.optional && <span className="text-ink-48"> · optional</span>}
                {byType.get(l.type) ? <span className="text-ink-48"> · {byType.get(l.type)} in the project</span> : null}
                {(fields.length > 0 || slots.length > 0) && (
                  <span className={`block ${HINT}`}>
                    {[...fields.map((f) => `${f.label}${f.required ? "*" : ""}`), ...slots.map((s) => `${s.label} (media)`)].join(", ")}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <p className={HINT}>
        {resources.length
          ? `Shared media: ${resources.length} (${[...byKind].map(([k, n]) => `${n} ${k}`).join(", ")}).`
          : "No shared media yet: units keep their own media lists (npm run contract:normalize in the POC repo makes them shared)."}{" "}
        Select an outline to edit its data.
      </p>
      {outlineLevels(template).length === 0 && <p className={HINT}>This template has no levels drawn as outlines.</p>}
    </div>
  );
}

/** Mounted only while the Checks section is open (they convert the whole project). */
function Checks({ project, template, base, onShow }: { project: Project; template: ContractTemplate | undefined; base?: ContractProject; onShow: Props["onShow"] }) {
  const deferred = useDeferredValue(project);
  const issues = useMemo(() => checkProject(deferred, template, base), [deferred, template, base]);
  const missing = useMemo(() => (template ? gaps(deferred, template) : []), [deferred, template]);
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const levelLabel = (type: string) => template?.levels.find((l) => l.type === type)?.label.toLowerCase() ?? type;
  return (
    <div className="space-y-2.5">
      <p className={`text-xs font-medium ${errors.length ? "text-danger" : "text-success"}`}>
        {errors.length || warnings.length
          ? `${errors.length} error${errors.length === 1 ? "" : "s"}, ${warnings.length} warning${warnings.length === 1 ? "" : "s"}`
          : template
            ? `Valid, and fits “${template.name}”`
            : "Valid"}
      </p>
      {issues.length > 0 && (
        <ul className="max-h-60 space-y-1 overflow-auto">
          {[...errors, ...warnings].slice(0, 50).map((i, n) => {
            const target = issueTarget(i.path);
            return (
              <li key={n} className="text-[12px] leading-snug">
                <span className={i.severity === "error" ? "text-danger" : "text-warning"}>●</span>{" "}
                {target ? (
                  <button type="button" className={LINK} onClick={() => onShow(target.scene, target.shape)}>
                    {target.shape ?? target.scene}
                  </button>
                ) : (
                  <span className="font-medium text-ink">{i.path}</span>
                )}{" "}
                <span className="text-ink-48">{i.message}</span>
              </li>
            );
          })}
          {issues.length > 50 && <li className={HINT}>…and {issues.length - 50} more</li>}
        </ul>
      )}
      {missing.length > 0 && (
        <div className="space-y-1">
          <span className={LABEL}>Required data missing</span>
          {missing.map((g) => (
            <p key={`${g.level}/${g.field.id}`} className="text-[12px] leading-snug">
              <span className="font-medium text-ink">{g.field.label}</span>{" "}
              <span className="text-ink-48">
                on {g.missing.length} of {g.of} {levelLabel(g.level)} outlines
              </span>{" "}
              <button type="button" className={LINK} onClick={() => onShow(g.missing[0].scene, g.missing[0].shape)}>
                Show first
              </button>
            </p>
          ))}
        </div>
      )}
      <p className={HINT}>
        {base
          ? "The file as Save would write it. Unsaved edits included."
          : "Only what the editor holds (no stored file here): references to things only the file has may show as missing. The full check: npm run contract:check in the POC repo."}
      </p>
    </div>
  );
}
