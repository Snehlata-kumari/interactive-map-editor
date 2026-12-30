import { Logo } from "@/components/atoms/logo";
import { Card } from "@/components/atoms/card";
import { MapShowcase } from "@/components/molecules/map-showcase";

/** The sign-in, sign-up and password pages: the form's card in a narrow column, and on wide screens the demo on its left. */
export function AuthShell({ title, description, footer, children }: {
  title: string;
  description?: string;
  /** Under the form: the way to the neighbouring page. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="apple-ui grid min-h-dvh bg-canvas text-ink lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-h-dvh items-center justify-center px-4 py-10">
        {/* Roomier than the editor: 40px fields and buttons. */}
        <div className="w-full max-w-90 space-y-4 [&_button]:h-10 [&_input:not([type=checkbox])]:h-10">
          <header className="flex items-center justify-center gap-2 pb-2 text-sm font-semibold">
            <Logo className="size-7" />
            Map Editor
          </header>
          <Card className="space-y-4 p-6">
            <div className="space-y-2 pb-2">
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              {description && <p className="text-md leading-relaxed text-muted-foreground">{description}</p>}
            </div>
            {children}
          </Card>
          <p className="text-center text-muted-foreground">For your team: invited and company addresses only.</p>
          {footer && <div className="pt-2 text-center text-muted-foreground">{footer}</div>}
        </div>
      </div>
      {/* After the form in reading order, on the left on screen. */}
      <MapShowcase className="order-first m-3 hidden rounded-xl lg:block" />
    </main>
  );
}
