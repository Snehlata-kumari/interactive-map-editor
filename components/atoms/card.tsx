import * as React from "react";
import { cn } from "cn";

/** shadcn/ui's Card: the white panel a form sits on. It doesn't float, so no shadow and control corners. */
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card" className={cn("rounded-lg border border-border bg-card p-5 text-card-foreground", className)} {...props} />;
}

/** A card's heading: the 13px section size, the same on every card. */
function CardTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 data-slot="card-title" className={cn("text-md font-semibold", className)} {...props} />;
}

/** The line under a card's heading: what the form does. */
function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="card-description" className={cn("text-muted-foreground", className)} {...props} />;
}

export { Card, CardDescription, CardTitle };
