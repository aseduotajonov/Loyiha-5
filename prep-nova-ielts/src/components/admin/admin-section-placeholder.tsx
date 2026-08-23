import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type AdminSectionPlaceholderProps = {
  title: string;
  description: string;
};

export function AdminSectionPlaceholder({ title, description }: AdminSectionPlaceholderProps) {
  return (
    <div className="grid gap-6">
      <Card className="border-border bg-white">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface-elevated p-4">
            <p className="font-semibold text-foreground">Table foundation</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Ready for searchable admin records.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-4">
            <p className="font-semibold text-foreground">Form foundation</p>
            <p className="mt-1 text-sm text-muted-foreground">Ready for create/edit workflows.</p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-4">
            <p className="font-semibold text-foreground">Modal and toast foundation</p>
            <p className="mt-1 text-sm text-muted-foreground">Used first in user management.</p>
          </div>
          <Button className="md:w-fit" variant="outline" disabled>
            Add item
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
