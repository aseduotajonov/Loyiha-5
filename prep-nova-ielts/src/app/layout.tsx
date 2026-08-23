import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { AppChrome } from "@/components/layout/app-chrome";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "PrepNova IELTS",
    template: "%s | PrepNova IELTS",
  },
  description:
    "Focused IELTS preparation with practice, feedback, progress tracking, and study planning.",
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
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground antialiased">
        <a
          href="#main-content"
          className="fixed left-4 top-3 z-[100] -translate-y-20 rounded-md bg-foreground px-4 py-3 text-sm font-semibold text-background shadow-lg transition-transform focus:translate-y-0 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          Skip to main content
        </a>
        <AppChrome>{children}</AppChrome>
      </body>
    </html>
  );
}
