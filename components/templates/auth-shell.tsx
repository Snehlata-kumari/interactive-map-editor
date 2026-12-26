import { MapPin } from "lucide-react";

/** The sign-in, sign-up and password pages: a plain page with one narrow column. */
export function AuthShell({ title, description, footer, children }: {
  title: string;
  description?: string;
  /** Under the form: the way to the neighbouring page. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="apple-ui flex min-h-dvh flex-col bg-surface text-ink">
      <header className="flex h-12 items-center gap-2 px-4 text-xs font-semibold">
        <MapPin className="size-4" aria-hidden />
        Map Editor
      </header>
      {/* Roomier than the editor: 40px fields and buttons. */}
      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-[300px] space-y-4 [&_button]:h-10 [&_input:not([type=checkbox])]:h-10">
          <div className="space-y-2 pb-2 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {description && <p className="text-muted-foreground">{description}</p>}
          </div>
          {children}
          {footer && <div className="pt-2 text-center text-muted-foreground">{footer}</div>}
        </div>
      </div>
    </main>
  );
}
