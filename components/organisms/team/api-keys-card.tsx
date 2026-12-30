"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useCallback, useEffect, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Button } from "@/components/atoms/button";
import { Card, CardDescription, CardTitle } from "@/components/atoms/card";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import { FormInput } from "@/components/molecules/form-field";
import { Notice } from "@/components/molecules/notice";
import { API_KEY } from "@/lib/form-schemas";
import type { ApiKey } from "@/lib/server/api-keys";
import { answer } from "@/lib/team-client";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Keys a client's own system uses to read and change this project's units. */
export function ApiKeysCard({ id }: { id: string }) {
  const url = `/api/team/projects/${id}/api-keys`;
  const [keys, setKeys] = useState<ApiKey[]>();
  const [fresh, setFresh] = useState<string>();
  const [error, setError] = useState<string>();
  const form = useForm({ mode: "onTouched", resolver: yupResolver(API_KEY), defaultValues: { name: "" } });

  const load = useCallback(async () => {
    try {
      setKeys((await answer<{ keys: ApiKey[] }>(await fetch(url), "Loading keys")).keys);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [url]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetched once on opening
    void load();
  }, [load]);

  const add = form.handleSubmit(async ({ name }) => {
    setError(undefined);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      setFresh((await answer<{ key: string }>(res, "Adding the key")).key);
      form.reset();
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  });
  const remove = async (keyId: string) => {
    setError(undefined);
    try {
      await answer(await fetch(`${url}/${keyId}`, { method: "DELETE" }), "Removing the key");
      setFresh(undefined);
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
  };

  return (
    <Card className="space-y-3">
      <div className="space-y-1">
        <CardTitle>API keys</CardTitle>
        <CardDescription>For a client&apos;s own system to read and change these units, without signing in.</CardDescription>
        <CardDescription className="break-all">
          <code>/api/client/projects/{id}/units</code> (GET, PUT) with <code>Authorization: Bearer &lt;key&gt;</code>
        </CardDescription>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {fresh && (
        <Notice tone="success">
          <p>Copy this key now. It isn&apos;t shown again.</p>
          <code className="block break-all font-medium select-all">{fresh}</code>
        </Notice>
      )}
      {!!keys?.length && (
        <ul className="divide-y divide-border">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{k.name}</span>
                <span className="block text-muted-foreground">
                  Added {day(k.createdAt)} · {k.lastUsedAt ? `last used ${day(k.lastUsedAt)}` : "never used"}
                </span>
              </span>
              <ConfirmButton
                label={`Remove the key ${k.name}`}
                confirmText="Remove?"
                className="h-7 cursor-pointer rounded-md px-2 font-medium text-muted-foreground hover:text-destructive"
                onConfirm={() => void remove(k.id)}
              >
                Remove
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
      <FormProvider {...form}>
        <form onSubmit={add} noValidate className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <FormInput label="Key name" name="name" required maxLength={80} placeholder="e.g. Sales CRM" />
          </div>
          <Button type="submit" variant="outline" className="mt-4.5" disabled={form.formState.isSubmitting}>
            Add key
          </Button>
        </form>
      </FormProvider>
    </Card>
  );
}
