import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import Script from "next/script";
import { Suspense } from "react";
import { AppChrome } from "@/components/layout/app-chrome";
import { motionInitScript } from "@/components/motion/reveal";
import { RouteProgress } from "@/components/motion/route-progress";
import { themeInitScript } from "@/components/theme/theme";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const siteDescription =
  "Focused IELTS preparation with practice, feedback, progress tracking, and study planning.";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: {
    default: "PrepNova IELTS",
    template: "%s | PrepNova IELTS",
  },
  description: siteDescription,
  openGraph: {
    type: "website",
    siteName: "PrepNova IELTS",
    title: "PrepNova IELTS",
    description: siteDescription,
    images: [{ url: "/images/prepnova-hero.png" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PrepNova IELTS",
    description: siteDescription,
    images: ["/images/prepnova-hero.png"],
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/assets/prepnova/brand/prepnova-favicon.svg", type: "image/svg+xml" },
      { url: "/assets/prepnova/brand/prepnova-favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/assets/prepnova/brand/prepnova-favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    shortcut: "/assets/prepnova/brand/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`h-full ${manrope.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {/* Sets the light/dark class before first paint to avoid a flash. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* Opts into scroll reveals before first paint when motion is allowed. */}
        <script dangerouslySetInnerHTML={{ __html: motionInitScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground antialiased">
        <a
          href="#main-content"
          className="fixed left-4 top-3 z-[100] -translate-y-20 rounded-md bg-foreground px-4 py-3 text-sm font-semibold text-background shadow-lg transition-transform focus:translate-y-0 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          Skip to main content
        </a>
        <Suspense fallback={null}>
          <RouteProgress />
        </Suspense>
        <AppChrome>{children}</AppChrome>
        {process.env.ENABLE_VERCEL_ANALYTICS === "true" ? (
          // Cookieless Vercel Web Analytics; enable it in the Vercel project first.
          <Script src="/_vercel/insights/script.js" strategy="afterInteractive" />
        ) : null}
      </body>
    </html>
  );
}

function siteUrl() {
  try {
    return new URL(
      process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || "http://127.0.0.1:3000",
    );
  } catch {
    return new URL("http://127.0.0.1:3000");
  }
}
