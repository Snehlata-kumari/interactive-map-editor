"use client";

import { FolderOpen, LogOut, User, Users } from "lucide-react";
import { signOut, useAccount } from "@/lib/use-account";
import { MENU_ITEM } from "@/components/molecules/menu";

/** The signed-in person's entries at the end of a menu; nothing without sign-in. */
export function AccountItems() {
  const user = useAccount();
  if (!user) return null;
  return (
    <>
      {/* A full page load, so the browser warns about unsaved work before leaving the editor. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className={MENU_ITEM} href="/projects">
        <FolderOpen className="size-4 shrink-0 text-ink-48" aria-hidden /> Shared projects
      </a>
      <a className={MENU_ITEM} href="/editor/profile">
        <User className="size-4 shrink-0 text-ink-48" aria-hidden /> Profile
      </a>
      {user.role === "admin" && (
        <a className={MENU_ITEM} href="/editor/people">
          <Users className="size-4 shrink-0 text-ink-48" aria-hidden /> People
        </a>
      )}
      <button type="button" className={MENU_ITEM} onClick={() => void signOut()}>
        <LogOut className="size-4 shrink-0 text-ink-48" aria-hidden />
        <span className="min-w-0">
          <span className="block">Sign out</span>
          <span className="block truncate text-ink-48">{user.email}</span>
        </span>
      </button>
    </>
  );
}
