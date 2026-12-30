"use client";

import { Check, Circle } from "lucide-react";
import { useWatch } from "react-hook-form";
import { PASSWORD_RULES } from "@/lib/password";

/** What a new password still needs, ticked off as it is typed. */
export function PasswordRules({ name }: { name: string }) {
  const value: string = useWatch({ name }) ?? "";
  return (
    <ul className="space-y-1 text-xs" aria-label="Password rules">
      {PASSWORD_RULES.map((rule) => {
        const isMet = rule.isMet(value);
        const Icon = isMet ? Check : Circle;
        return (
          <li key={rule.label} className={`flex items-center gap-1.5 ${isMet ? "text-foreground" : "text-muted-foreground"}`}>
            <Icon className={isMet ? "size-3.5 text-primary" : "size-3.5 p-1"} aria-hidden />
            {rule.label}
            <span className="sr-only">{isMet ? "(done)" : "(still needed)"}</span>
          </li>
        );
      })}
    </ul>
  );
}
