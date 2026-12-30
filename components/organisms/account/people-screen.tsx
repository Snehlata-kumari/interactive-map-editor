"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useCallback, useEffect, useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { Button } from "@/components/atoms/button";
import { Card, CardDescription, CardTitle } from "@/components/atoms/card";
import { Spinner } from "@/components/atoms/spinner";
import { FormInput } from "@/components/molecules/form-field";
import { Notice } from "@/components/molecules/notice";
import { Select } from "@/components/molecules/select";
import { INVITE } from "@/lib/form-schemas";
import type { Role } from "@/lib/server/access";
import type { Invite, Person } from "@/lib/server/users";

const ROLES = [
  { value: "member", label: "Member" },
  { value: "admin", label: "Admin" },
];

/** Who can use the editor: accounts, invitations, roles (admins only). `me`: the signed-in admin. */
export function PeopleScreen({ me }: { me: string }) {
  const [list, setList] = useState<{ users: Person[]; invites: Invite[] }>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const form = useForm({ mode: "onTouched", resolver: yupResolver(INVITE), defaultValues: { email: "", role: "member" as Role } });

  const load = useCallback(async () => {
    const res = await fetch("/api/users");
    if (!res.ok) return setError("Couldn't load the list. Reload the page.");
    setList((await res.json()) as { users: Person[]; invites: Invite[] });
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetched once on opening
    void load();
  }, [load]);

  /** The answer when it worked, else null; the list is read again either way. */
  const send = async (url: string, method: string, body: object) => {
    setError(undefined);
    setNotice(undefined);
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { error?: string; emailed?: boolean } | null;
    if (!res?.ok) setError(data?.error ?? "That didn't work. Try again.");
    await load();
    return res?.ok ? data : null;
  };

  const handleInvite = form.handleSubmit(async ({ email, role }) => {
    const done = await send("/api/users/invites", "POST", { email, role });
    if (!done) return;
    setNotice(done.emailed ? `Invitation emailed to ${email}.` : `No email was sent. Ask ${email} to open the sign-in page and create an account.`);
    form.reset({ email: "", role });
  });

  return (
    <div className="space-y-4 text-ink">
      <Card>
        <FormProvider {...form}>
        <form onSubmit={handleInvite} noValidate className="flex flex-wrap items-start gap-2">
          <div className="basis-full space-y-1 pb-2">
            <CardTitle>Invite someone</CardTitle>
            <CardDescription>Admins manage people and can open every project.</CardDescription>
          </div>
          <div className="min-w-48 flex-1">
            <FormInput label="Email" name="email" type="email" required placeholder="name@company.com" />
          </div>
          <div className="flex flex-col gap-1.5">
            <p aria-hidden className="font-medium leading-none">Role</p>
            <Controller control={form.control} name="role" render={({ field }) => <Select className="h-8! w-28!" aria-label="Role" value={field.value} onChange={field.onChange} options={ROLES} />} />
          </div>
          {/* Level with the inputs, under their labels. */}
          <Button type="submit" className="mt-4.5" disabled={form.formState.isSubmitting}>Send invite</Button>
          <p className="basis-full text-muted-foreground">They get an account only with this address.</p>
        </form>
        </FormProvider>
      </Card>

      {error && <Notice tone="error">{error}</Notice>}
      {notice && <Notice tone="info">{notice}</Notice>}

      {!list ? (
        !error && <Spinner className="size-4" />
      ) : (
        <Card className="py-3">
            <div className="flex justify-between border-b border-border pb-2 text-muted-foreground">
              <span>Name</span>
              <span>Access</span>
            </div>
            <ul className="divide-y divide-border">
              {list.users.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {u.name}
                      {u.id === me && " (you)"}
                    </span>
                    <span className="block truncate text-muted-foreground">
                      {u.email}
                      {!u.emailVerified && " · email not confirmed"}
                    {u.twoFactorEnabled && " · two-step on"}
                      {u.disabled && " · disabled"}
                    </span>
                  </span>
                  {u.id === me && <span className="text-muted-foreground">{u.role === "admin" ? "Admin" : "Member"}</span>}
                  {u.id !== me && (
                    <>
                      <Select className="w-28!" value={u.role} onChange={(v) => void send(`/api/users/${u.id}`, "PATCH", { role: v })} options={ROLES} />
                      {u.twoFactorEnabled && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => void send(`/api/users/${u.id}`, "PATCH", { resetTwoStep: true })}>
                          Reset two-step
                        </Button>
                      )}
                      <Button type="button" variant="outline" size="sm" onClick={() => void send(`/api/users/${u.id}`, "PATCH", { disabled: !u.disabled })}>
                        {u.disabled ? "Enable" : "Disable"}
                      </Button>
                    </>
                  )}
                </li>
              ))}
              {list.invites.map((i) => (
                <li key={i.email} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1 truncate">
                    {i.email} <span className="text-muted-foreground">· invited as {i.role}</span>
                  </span>
                  <Button type="button" variant="ghost" size="sm" onClick={() => void send("/api/users/invites", "DELETE", { email: i.email })}>
                    Take back
                  </Button>
                </li>
              ))}
            </ul>
        </Card>
      )}
    </div>
  );
}
