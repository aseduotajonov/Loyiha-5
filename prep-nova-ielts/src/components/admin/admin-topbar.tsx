import type { Session } from "next-auth";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type AdminTopbarProps = {
  session: Session;
};

export function AdminTopbar({ session }: AdminTopbarProps) {
  return (
    <header className="border-b border-border bg-white/90 backdrop-blur-xl">
      <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-6">
        <form action="/admin/users" className="flex w-full max-w-md gap-2">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              name="q"
              className="border-input bg-surface-elevated pl-9"
              placeholder="Search users..."
              aria-label="Search users"
            />
          </label>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-elevated px-3 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-subtle text-sm font-semibold text-primary">
            {(session.user.name ?? session.user.email ?? "A").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              {session.user.name ?? "Admin"}
            </p>
            <p className="truncate text-xs text-muted-foreground">{session.user.email}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
