/** One settings section: a heading, a line about it, and its controls; divided by hairlines. */
export function ProfilePart({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-t border-border py-6">
      <div className="space-y-1">
        <h2 className="text-[13px] font-semibold">{title}</h2>
        <p className="text-muted-foreground">{description}</p>
      </div>
      <div className="max-w-80 space-y-5">{children}</div>
    </section>
  );
}
