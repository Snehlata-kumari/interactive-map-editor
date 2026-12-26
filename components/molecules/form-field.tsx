import { useId } from "react";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";

/** A labelled input of an ordinary form (submitted as a whole, unlike Field). */
export function FormField({ label, hint, ...input }: { label: string; hint?: string } & React.ComponentProps<"input">) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input {...input} id={id} className="read-only:bg-muted read-only:text-muted-foreground" aria-describedby={hint ? `${id}-hint` : undefined} />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
