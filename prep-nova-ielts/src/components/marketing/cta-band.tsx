import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";

type CtaBandProps = {
  title?: string;
  description?: string;
  href?: string;
  label?: string;
};

/** Closing call to action shared by the public pages. */
export function CtaBand({
  title = "Ready to find your starting band?",
  description = "Take the free diagnostic and get a clear next step in under an hour.",
  href = "/tests/diagnostic",
  label = "Start free diagnostic",
}: CtaBandProps) {
  return (
    <section className="px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <Reveal
        variant="scale"
        className="pn-learner-hero pn-tone-violet mx-auto max-w-[1200px] rounded-[32px] px-6 py-14 text-center sm:px-10 lg:py-16"
      >
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-balance text-3xl font-bold tracking-[-0.04em] sm:text-[2.6rem] sm:leading-[1.1]">
            {title}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-white/65">
            {description}
          </p>
          <Button
            asChild
            variant="pricingContrast"
            size="lg"
            className="mt-8 h-13 rounded-xl px-7"
          >
            <Link href={href} prefetch={false}>
              {label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Reveal>
    </section>
  );
}
