"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/**
 * Runs before first paint (inlined in <head>). It opts the page into scroll
 * reveals only when motion is allowed, and backs out if no <Reveal> ever
 * starts observing, so content can never stay hidden.
 */
export const motionInitScript = `(function(){try{var h=document.documentElement;if(!("IntersectionObserver" in window)||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;h.classList.add("pn-motion");setTimeout(function(){if(!window.__pnReveal)h.classList.remove("pn-motion");},4000);}catch(e){}})();`;

declare global {
  interface Window {
    __pnReveal?: boolean;
  }
}

type RevealProps = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** "group" cascades the direct children instead of moving the box itself. */
  variant?: "up" | "scale" | "group";
  /** Extra delay before the reveal starts, in milliseconds. */
  delay?: number;
  as?: "div" | "ol" | "ul" | "section";
};

/**
 * Fades its content up once it scrolls into view. The class lives in React
 * state, so the server HTML and the first client render always match.
 * Content above the fold reveals right after hydration.
 */
export function Reveal({
  children,
  className,
  style,
  variant = "up",
  delay,
  as: Tag = "div",
}: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    window.__pnReveal = true;
    const element = ref.current;
    if (!element) return;
    // Without html.pn-motion nothing is hidden, so there is nothing to do.
    if (!document.documentElement.classList.contains("pn-motion")) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setRevealed(true);
        observer.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={cn(
        variant === "group" ? "pn-reveal-group" : "pn-reveal",
        variant === "scale" && "pn-reveal--scale",
        revealed && "is-revealed",
        className,
      )}
      style={
        delay
          ? ({ ...style, "--pn-reveal-delay": `${delay}ms` } as CSSProperties)
          : style
      }
    >
      {children}
    </Tag>
  );
}
