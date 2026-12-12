import { RouteSkeleton } from "@/components/motion/route-skeleton";

// Also covers deeper segments: RouteSkeleton picks by the incoming URL.
export default function Loading() {
  return <RouteSkeleton />;
}
