import { RouteSkeleton } from "@/components/motion/route-skeleton";

// Picks the skeleton for the incoming URL, so the learner sidebar or exam
// screen stays in place while a page loads.
export default function Loading() {
  return <RouteSkeleton />;
}
