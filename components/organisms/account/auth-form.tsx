"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useState } from "react";
import { FormProvider, useForm, type DefaultValues, type FieldValues, type Resolver } from "react-hook-form";
import type { InferType, ObjectSchema } from "yup";
import { Button } from "@/components/atoms/button";
import { Spinner } from "@/components/atoms/spinner";
import { Notice } from "@/components/molecules/notice";

/**
 * The fields (FormInput), one button and what came of it. `onSubmit` gets the
 * values once they pass `schema`, and answers with what to say, or nothing when
 * it leaves the page.
 */
export function AuthForm<T extends FieldValues>({ schema, defaultValues, action, variant, fit, onSubmit, children }: {
  schema: ObjectSchema<T>;
  defaultValues?: DefaultValues<FieldValues>;
  action: string;
  /** The button's look: the screen's main action is the solid default. */
  variant?: "outline" | "destructive";
  /** A button as wide as its words (settings); else the full width. */
  fit?: boolean;
  onSubmit: (values: InferType<ObjectSchema<T>>) => Promise<{ error?: string; done?: string } | void>;
  children?: React.ReactNode;
}) {
  const [isBusy, setBusy] = useState(false);
  const [result, setResult] = useState<{ error?: string; done?: string }>({});
  const form = useForm<FieldValues>({ mode: "onTouched", resolver: yupResolver(schema) as unknown as Resolver<FieldValues>, defaultValues });

  const handleSubmit = form.handleSubmit(async (values, event) => {
    const element = event?.target as HTMLFormElement | undefined;
    setBusy(true);
    setResult({});
    const answer = await onSubmit(values as InferType<ObjectSchema<T>>);
    if (!answer) return; // on the way to another page: stay busy
    setBusy(false);
    setResult(answer);
    if (answer.done) element?.querySelectorAll<HTMLInputElement>("input[data-password]").forEach((i) => form.resetField(i.name));
  });

  return (
    <FormProvider {...form}>
      {/* noValidate: the schema's messages, not the browser's bubbles. */}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {children}
        {result.error && <Notice tone="error">{result.error}</Notice>}
        {result.done && <Notice tone="success">{result.done}</Notice>}
        <div className={fit ? "flex" : "grid"}>
          <Button type="submit" variant={variant} size={fit ? "default" : "lg"} disabled={isBusy} aria-busy={isBusy}>
            {isBusy && <Spinner className="size-4" />}
            {action}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
