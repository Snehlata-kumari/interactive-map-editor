import { MapPin } from "lucide-react";
import { Card } from "@/components/atoms/card";

/** The sign-in, sign-up and password pages: one card in the middle of the page. */
export function AuthShell({ title, description, footer, children }: {
  title: string;
  description?: string;
  /** Under the form: the way to the neighbouring page. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="apple-ui flex min-h-dvh flex-col bg-canvas text-ink">
      <header className="flex h-12 items-center gap-2 px-4 text-xs font-semibold">
        <MapPin className="size-4" aria-hidden />
        Map Editor
      </header>
      {/* Roomier than the editor: 40px fields and buttons. */}
      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-[360px] space-y-4 [&_button]:h-10 [&_input:not([type=checkbox])]:h-10">
          <Card className="space-y-4 p-6">
            <div className="space-y-2 pb-2 text-center">
              <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
              {description && <p className="text-muted-foreground">{description}</p>}
            </div>
            {children}
          </Card>
          {footer && <div className="pt-2 text-center text-muted-foreground">{footer}</div>}
        </div>
      </div>
    </main>
  );
}
