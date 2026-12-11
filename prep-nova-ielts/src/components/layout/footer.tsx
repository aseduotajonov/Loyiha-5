import Link from "next/link";
import Image from "next/image";
import { prepnovaBrand } from "@/components/prepnova/prepnova-assets";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { getPublicSiteConfiguration } from "@/lib/public-site";

export function Footer() {
  const { legalOperatorName, supportEmail } = getPublicSiteConfiguration();

  return (
    <footer className="border-t border-border bg-muted/40 text-foreground">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 text-sm sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_2fr]">
          <div className="max-w-sm space-y-4">
            <div className="flex items-center gap-3">
              <Image
                src={prepnovaBrand.monochrome}
                alt="PrepNova"
                width={180}
                height={61}
                className="h-auto w-40 dark:[filter:brightness(0)_invert(1)]"
              />
              <div>
                <p className="text-xs text-muted-foreground">
                  Know what to improve next.
                </p>
              </div>
            </div>
            <p className="leading-6 text-muted-foreground">
              Independent IELTS preparation with focused practice, transparent
              estimates, and actionable feedback across{" "}
              {SPEAKING_ENABLED
                ? "all four skills"
                : "Listening, Reading, and Writing"}
              .
            </p>
          </div>
          <nav
            className="grid grid-cols-2 gap-8 sm:grid-cols-4"
            aria-label="Footer navigation"
          >
            <FooterGroup
              title="Platform"
              links={[
                ["How It Works", "/#how-it-works"],
                ["AI Features", "/features"],
                ["Pricing", "/pricing"],
                ["All Tests", "/tests"],
              ]}
            />
            <FooterGroup
              title="IELTS Skills"
              links={[
                ["Listening", "/tests/listening"],
                ["Reading", "/tests/reading"],
                ["Writing", "/writing"],
                ...(SPEAKING_ENABLED ? [["Speaking", "/speaking"] as [string, string]] : []),
              ]}
            />
            <FooterGroup
              title="Resources"
              links={[
                ["Features", "/features"],
                ["Help & FAQ", "/faq"],
                ["Blog", "/blog"],
                ["Contact", "/contact"],
                ["About", "/about"],
              ]}
            />
            <FooterGroup
              title="Legal"
              links={[
                ["Privacy", "/privacy"],
                ["Terms", "/terms"],
                ["Refund Policy", "/refund-policy"],
                ["Disclaimer", "/disclaimer"],
              ]}
            />
          </nav>
        </div>
        <div className="flex flex-col gap-3 border-t border-border pt-6 text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-3xl">
            &copy; {new Date().getFullYear()}{" "}
            {legalOperatorName ?? "PrepNova IELTS"}. All rights reserved. Not
            affiliated with IELTS, British Council, IDP, or Cambridge.
          </p>
          {supportEmail ? (
            <Link
              className="font-medium text-muted-foreground transition hover:text-primary"
              href={`mailto:${supportEmail}`}
            >
              Support: {supportEmail}
            </Link>
          ) : null}
        </div>
      </div>
    </footer>
  );
}

function FooterGroup({
  title,
  links,
}: {
  title: string;
  links: readonly (readonly [string, string])[];
}) {
  return (
    <div>
      <p className="font-semibold text-foreground">{title}</p>
      <ul className="mt-4 grid gap-3 text-muted-foreground">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              className="transition hover:text-primary"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
