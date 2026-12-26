"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/atoms/button";
import { Card, CardTitle } from "@/components/atoms/card";
import { Spinner } from "@/components/atoms/spinner";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import { FormField } from "@/components/molecules/form-field";
import { Notice } from "@/components/molecules/notice";
import { Select } from "@/components/molecules/select";
import type { Member } from "@/lib/server/team-members";
import { answer } from "@/lib/team-client";

const ROLES = [
  { value: "editor", label: "Can edit" },
  { value: "viewer", label: "Can view" },
];
const TEXT_BUTTON = "h-7 cursor-pointer rounded-md px-2 font-medium text-muted-foreground hover:text-ink";

/** Who a project is shared with; its owner (or an admin) adds, changes and removes them. */
export function ShareScreen({ id, me, canManage }: { id: string; me: string; canManage: boolean }) {
  const router = useRouter();
  const url = `/api/team/projects/${id}/members`;
  const [members, setMembers] = useState<Member[]>();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  const load = useCallback(async () => {
    try {
      setMembers((await answer<{ members: Member[] }>(await fetch(url), "Loading")).members);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [url]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetched once on opening
    void load();
  }, [load]);

  const send = async (method: string, body: object) => {
    setError(undefined);
    setNotice(undefined);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return await answer<{ result?: string }>(res, "That");
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      await load();
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const done = await send("POST", { email, role });
    if (!done) return;
    setNotice(done.result === "invited" ? `${email} has no account yet. The project appears once they create one with that address. No email was sent, so let them know.` : `${email} can now open this project.`);
    setEmail("");
  };

  const leave = async () => {
    if (await send("DELETE", { email: me })) router.push("/projects");
  };

  return (
    <div className="space-y-4 text-ink">
      {canManage && (
        <Card>
          <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-2">
            <CardTitle className="basis-full pb-1">Add people</CardTitle>
            <div className="min-w-48 flex-1">
              <FormField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
            </div>
            <div className="flex flex-col gap-1.5">
              <p aria-hidden className="font-medium leading-none">Access</p>
              <Select className="h-8! w-28!" aria-label="Access" value={role} onChange={setRole} options={ROLES} />
            </div>
            <Button type="submit">Add</Button>
          </form>
        </Card>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {notice && <Notice tone="info">{notice}</Notice>}
      {!members ? (
        !error && <Spinner className="size-4" />
      ) : (
        <Card className="py-1">
          <CardTitle className="border-b border-border py-2">People with access</CardTitle>
        <ul className="divide-y divide-border">
            {members.map((m) => {
              const isMe = m.email.toLowerCase() === me.toLowerCase();
              return (
                <li key={m.email} className="flex flex-wrap items-center gap-2 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {m.name ?? m.email}
                      {isMe && " (you)"}
                    </span>
                    <span className="block truncate text-muted-foreground">{m.name ? m.email : "No account yet"}</span>
                  </span>
                  {m.role === "owner" ? (
                    <span className="text-muted-foreground">Owner</span>
                  ) : canManage ? (
                    <>
                      <Select className="w-28!" aria-label={`Access of ${m.email}`} value={m.role} onChange={(v) => void send("POST", { email: m.email, role: v })} options={ROLES} />
                      {m.userId && (
                        <ConfirmButton label={`Make ${m.email} the owner`} confirmText="Hand it over?" className={TEXT_BUTTON} onConfirm={() => void send("PATCH", { owner: m.userId }).then(() => router.refresh())}>
                          Make owner
                        </ConfirmButton>
                      )}
                      <Button type="button" variant="outline" size="sm" onClick={() => void send("DELETE", { email: m.email })}>
                        Remove
                      </Button>
                    </>
                  ) : (
                    <>
                      <span className="text-muted-foreground">{ROLES.find((r) => r.value === m.role)?.label}</span>
                      {isMe && (
                        <ConfirmButton label="Leave this project" confirmText="Leave?" className={TEXT_BUTTON} onConfirm={() => void leave()}>
                          Leave
                        </ConfirmButton>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
