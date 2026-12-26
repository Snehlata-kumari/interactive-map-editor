"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { useFormContext } from "react-hook-form";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";

/** A labelled input of an ordinary form (submitted as a whole, unlike Field). */
export function FormField({ label, hint, error, ...input }: { label: string; hint?: string; error?: string } & React.ComponentProps<"input">) {
  const id = useId();
  const [isShown, setIsShown] = useState(false);
  const isPassword = input.type === "password";
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ");
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          // Addresses aren't words: no capital at the start, no spelling marks.
          {...(input.type === "email" && { autoCapitalize: "none", spellCheck: false })}
          {...input}
          type={isShown ? "text" : input.type}
          id={id}
          data-password={isPassword || undefined}
          className={`read-only:bg-muted read-only:text-muted-foreground ${isPassword ? "pr-9" : ""}`}
          aria-invalid={!!error || undefined}
          aria-describedby={described || undefined}
        />
        {isPassword && (
          <button
            type="button"
            className="absolute inset-y-0 right-0 flex w-9 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
            aria-label={`Show ${label.toLowerCase()}`}
            aria-pressed={isShown}
            title={isShown ? "Hide" : "Show"}
            onClick={() => setIsShown(!isShown)}
          >
            {isShown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

/** A FormField that belongs to the react-hook-form around it. */
export function FormInput({ name, ...field }: { name: string } & Omit<React.ComponentProps<typeof FormField>, "name" | "error">) {
  const { register, formState } = useFormContext();
  return <FormField {...field} {...register(name)} error={formState.errors[name]?.message as string | undefined} />;
}
