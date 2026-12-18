"use client";

import { FileText, Upload, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { assetKey, fileIssue, type DraftFile } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { BUTTON, HINT, LABEL } from "@/components/atoms/styles";
import { Spinner } from "@/components/atoms/spinner";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import { Select } from "@/components/molecules/select";

type Asset = ContractTemplate["assets"][number];

const mb = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const short = (m: string) => (m === "image/svg+xml" ? "SVG" : m === "model/gltf-binary" ? "GLB" : m.split("/")[1].toUpperCase());

/**
 * The files of one template asset for one entity (or the project): upload,
 * see them, remove them. A file is checked against the asset's rules here
 * (format, size) and by the server (pixels, aspect) before it is kept. A
 * reusable asset (a typical floor plan) can take a file already uploaded for
 * another entity.
 */
export function FileSlot({ draftId, asset, entity, resource, label, files, onAdd, onRemove, beforeUpload }: {
  draftId: string;
  asset: Asset;
  entity?: string;
  /** For the items of a shared media (instead of an entity). */
  resource?: string;
  /** Instead of the asset's label. */
  label?: string;
  /** Saves the draft first: the server checks the entity / resource exists. */
  beforeUpload?: () => Promise<void>;
  /** Every file of the draft. */
  files: DraftFile[];
  onAdd: (file: DraftFile) => void;
  onRemove: (file: DraftFile) => void;
}) {
  const key = assetKey(asset);
  const mine = files.filter((f) => f.asset === key && f.entity === entity && f.resource === resource);
  const others = asset.reusable && !resource ? files.filter((f) => f.asset === key && !f.resource && f.entity !== entity && !mine.some((m) => m.src === f.src)) : [];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const full = !asset.multiple && mine.length > 0;

  const upload = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    setError(undefined);
    try {
      await beforeUpload?.();
      for (const file of [...list].slice(0, asset.multiple ? undefined : 1)) {
        const early = fileIssue(asset, { mime: file.type || "application/octet-stream", bytes: file.size });
        if (early) throw new Error(`“${file.name}”: ${early}`);
        const body = new FormData();
        body.append("file", file);
        body.append("asset", key);
        if (entity) body.append("entity", entity);
        if (resource) body.append("resource", resource);
        const res = await fetch(`/api/drafts/${draftId}/files`, { method: "POST", body });
        const data = (await res.json()) as DraftFile & { error?: string };
        if (!res.ok) throw new Error(data.error ?? `Upload failed (${res.status})`);
        onAdd(data);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const rules = [asset.mime.map(short).join(" / "), asset.maxBytes && `up to ${mb(asset.maxBytes)}`, asset.minWidth && `at least ${asset.minWidth} px wide`, asset.aspect].filter(Boolean).join(" · ");
  return (
    <div className="space-y-1.5" data-path={entity ? `files.${key}.${entity}` : resource ? undefined : `files.${key}`}>
      <span className={LABEL} id={id}>
        {label ?? asset.label}
        {asset.required && !resource && <span className="text-danger"> *</span>}
      </span>
      {mine.length > 0 && (
        <ul className="space-y-1">
          {mine.map((f) => (
            <li key={f.id} data-path={`files.${f.id}`} className="flex items-center gap-2 rounded-md bg-parchment px-2 py-1 text-xs">
              {f.mime.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.src} alt="" className="size-8 shrink-0 rounded object-cover" />
              ) : (
                <FileText className="size-4 shrink-0 text-ink-48" aria-hidden />
              )}
              <span className="min-w-0 flex-1 truncate" title={f.name}>
                {f.name}
              </span>
              <span className="shrink-0 text-[12px] text-ink-48">
                {f.width ? `${f.width} × ${f.height} · ` : ""}
                {mb(f.bytes)}
              </span>
              <ConfirmButton label={`Remove ${f.name}`} confirmText="Delete file?" onConfirm={() => onRemove(f)}>
                <X className="size-3.5" aria-hidden />
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <div
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes("Files")) return;
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (!busy) void upload(e.dataTransfer.files);
          }}
          className={`flex flex-wrap items-center gap-2 rounded-lg border border-dashed p-2 ${over ? "border-action bg-selected" : "border-hairline-strong"}`}
        >
          <input ref={input} type="file" className="sr-only" accept={asset.mime.join(",")} multiple={asset.multiple} aria-labelledby={id} onChange={(e) => upload(e.target.files)} />
          <button type="button" className={BUTTON} disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <Spinner className="size-3.5" /> : <Upload className="size-3.5" aria-hidden />}
            {busy ? "Uploading…" : mine.length ? "Add more" : asset.multiple ? "Upload files" : "Upload"}
          </button>
          <span className={HINT}>{over ? "Drop to upload" : `or drop ${asset.multiple ? "files" : "a file"} here`}</span>
          {others.length > 0 && (
            <span className="min-w-40 flex-1">
              <Select
                value=""
                placeholder="Use one already uploaded…"
                onChange={(src) => {
                  const f = others.find((o) => o.src === src);
                  if (f) onAdd({ ...f, id: `${f.id}-${entity ?? "project"}`, entity });
                }}
                options={[...new Map(others.map((o) => [o.src, o])).values()].map((o) => ({ value: o.src, label: o.name }))}
                aria-label={`${asset.label}: use a file already uploaded`}
              />
            </span>
          )}
        </div>
      )}
      {error && (
        <span role="alert" className="block text-[12px] leading-snug text-danger">
          {error}
        </span>
      )}
      <span className={`block ${HINT}`}>{`${asset.spec} (${rules})`}</span>
    </div>
  );
}
