import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type AdminStatCardProps = {
  title: string;
  value: ReactNode;
  description?: string;
  icon?: LucideIcon;
};

export function AdminStatCard({ title, value, description, icon: Icon }: AdminStatCardProps) {
  return (
    <Card className="h-full border-border bg-white">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="grid gap-1.5">
          <CardTitle className="text-base">{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </div>
        {Icon ? (
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-subtle text-primary">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        ) : null}
      </CardHeader>
      <CardContent className="text-3xl font-semibold tracking-tight text-foreground">
        {value}
      </CardContent>
    </Card>
  );
}
