import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Full mock tests" };

export default function LegacyFullMockPage() {
  redirect("/full-mock");
}
