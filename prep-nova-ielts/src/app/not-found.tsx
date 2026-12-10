import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="pn-page-hero relative isolate flex min-h-[70vh] w-full items-center justify-center overflow-hidden px-5 py-20 text-center">
      <div className="mx-auto max-w-xl">
        <p className="pn-hero-gradient-text text-[clamp(6rem,22vw,10rem)] font-bold leading-none tracking-[-0.06em]">
          404
        </p>
        <h1 className="mt-4 text-3xl font-bold tracking-[-0.04em] text-foreground sm:text-4xl">
          This page went off-script.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-base leading-7 text-muted-foreground">
          The page you requested does not exist or has moved.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="h-12 rounded-xl px-6">
            <Link href="/">
              Go home
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-12 rounded-xl px-6">
            <Link href="/tests">Browse tests</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
