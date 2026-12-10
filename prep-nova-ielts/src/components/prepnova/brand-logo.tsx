import Image from "next/image";
import { cn } from "@/lib/utils";
import { prepnovaBrand } from "./prepnova-assets";

type BrandLogoProps = {
  className?: string;
  width?: number;
  /** Ignored: the height always follows the artwork's 360:122 ratio. */
  height?: number;
  priority?: boolean;
  alt?: string;
};

// Intrinsic size of both horizontal wordmark SVGs.
const LOGO_RATIO = 122 / 360;

/** Horizontal wordmark that swaps to light ink in dark mode. */
export function BrandLogo({
  className,
  width = 190,
  priority = false,
  alt = "PrepNova",
}: BrandLogoProps) {
  const height = Math.round(width * LOGO_RATIO);
  return (
    <>
      <Image
        src={prepnovaBrand.horizontal}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        className={cn("h-auto dark:hidden", className)}
      />
      <Image
        src={prepnovaBrand.horizontalDark}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        className={cn("hidden h-auto dark:block", className)}
      />
    </>
  );
}
