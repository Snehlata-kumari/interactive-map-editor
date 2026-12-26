"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/atoms/button";
import { Card, CardTitle } from "@/components/atoms/card";
import { Spinner } from "@/components/atoms/spinner";
import { FormField } from "@/components/molecules/form-field";
import { Notice } from "@/components/molecules/notice";
import { Select } from "@/components/molecules/select";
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
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");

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

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const done = await send("/api/users/invites", "POST", { email, role });
    if (!done) return;
    setNotice(done.emailed ? `Invitation emailed to ${email}.` : `No email was sent. Ask ${email} to open the sign-in page and create an account.`);
    setEmail("");
  };

  return (
    <div className="space-y-4 text-ink">
      <Card>
        <form onSubmit={handleInvite} className="flex flex-wrap items-end gap-2">
          <CardTitle className="basis-full pb-1">Invite someone</CardTitle>
          <div className="min-w-48 flex-1">
            <FormField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
          </div>
          <div className="flex flex-col gap-1.5">
            <p aria-hidden className="font-medium leading-none">Role</p>
            <Select className="h-8! w-28!" aria-label="Role" value={role} onChange={(v) => setRole(v as Role)} options={ROLES} />
          </div>
          <Button type="submit">Send invite</Button>
          <p className="basis-full text-muted-foreground">They get an account only with this address.</p>
        </form>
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
