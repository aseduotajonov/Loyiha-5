import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type MetricCardProps = {
  title: string;
  value: ReactNode;
  description?: string;
};

export function MetricCard({ title, value, description }: MetricCardProps) {
  return (
    <Card className="h-full overflow-hidden">
      <CardHeader>
        <CardTitle className="text-base text-foreground">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between gap-4">
          <p className="text-4xl font-semibold tracking-tight text-foreground">{value}</p>
          <span className="h-12 w-16 rounded-t-xl bg-primary-subtle" aria-hidden="true" />
        </div>
      </CardContent>
    </Card>
  );
}
