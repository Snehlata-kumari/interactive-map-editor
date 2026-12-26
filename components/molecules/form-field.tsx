"use client";

import { useId } from "react";
import { useFormContext } from "react-hook-form";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";

/** A labelled input of an ordinary form (submitted as a whole, unlike Field). */
export function FormField({ label, hint, error, ...input }: { label: string; hint?: string; error?: string } & React.ComponentProps<"input">) {
  const id = useId();
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ");
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input {...input} id={id} className="read-only:bg-muted read-only:text-muted-foreground" aria-invalid={!!error || undefined} aria-describedby={described || undefined} />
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
