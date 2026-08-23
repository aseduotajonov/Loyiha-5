import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { PageHeader } from "@/components/marketing/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicSiteConfiguration } from "@/lib/public-site";

export const metadata: Metadata = {
  title: "Contact and support",
  description: "Find configured support and self-service options for PrepNova IELTS.",
};

export default function ContactPage() {
  const { supportEmail } = getPublicSiteConfiguration();

  return (
    <div className="bg-white">
      <PageHeader
        eyebrow="Contact"
        title="Contact PrepNova IELTS"
        description="Use email when direct support is available, or open the FAQ and account tools for self-service help."
      />
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-[0.8fr_1.2fr] lg:px-8">
        <Card>
          <CardHeader>
            <div className="flex h-11 w-11 items-center justify-center rounded-md bg-secondary text-primary">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </div>
            <CardTitle>{supportEmail ? "Email support" : "Support status"}</CardTitle>
            <CardDescription>
              {supportEmail
                ? "Use email for account, privacy, or billing questions."
                : "Email support is currently unavailable."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {supportEmail ? (
              <Button asChild variant="outline">
                <Link href={`mailto:${supportEmail}`}>{supportEmail}</Link>
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground" role="status">
                Please use the self-service links on this page while email support is unavailable.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Self-service</CardTitle>
            <CardDescription>
              Review common questions or manage an existing subscription from your account.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row">
            <Button asChild>
              <Link href="/faq">Read help and FAQ</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/billing">Manage billing</Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
