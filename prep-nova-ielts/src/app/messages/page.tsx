import { redirect } from "next/navigation";

// Not launched yet and not linked anywhere: send old bookmarks to the dashboard.
export default function Page() {
  redirect("/dashboard");
}
