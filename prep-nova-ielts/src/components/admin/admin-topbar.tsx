import type { Session } from "next-auth";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoutButton } from "@/components/auth/logout-button";

type AdminTopbarProps = {
  session: Session;
};

export function AdminTopbar({ session }: AdminTopbarProps) {
  const name = session.user.name ?? "Admin";
  const initial = (session.user.name ?? session.user.email ?? "A")
    .slice(0, 1)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <form action="/admin/users" className="flex w-full max-w-md gap-2">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              name="q"
              className="rounded-full border-border bg-card pl-10"
              placeholder="Search users by name or email"
              aria-label="Search users"
            />
          </label>
          <Button type="submit" variant="outline" className="rounded-full">
            Search
          </Button>
        </form>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-3 rounded-full border border-border bg-card py-1.5 pl-1.5 pr-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary to-[#8b5cf6] text-sm font-bold text-white">
              {initial}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {name}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {session.user.email}
              </p>
            </div>
          </div>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
