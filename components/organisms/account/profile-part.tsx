import { Card, CardTitle } from "@/components/atoms/card";

/** One settings section on its own card: a heading, a line about it, and its controls. */
export function ProfilePart({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card className="grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-6">
      <div className="space-y-1">
        <CardTitle>{title}</CardTitle>
        <p className="text-muted-foreground">{description}</p>
      </div>
      <div className="space-y-4 [&>form+form]:border-t [&>form+form]:border-border [&>form+form]:pt-4">{children}</div>
    </Card>
  );
}
