"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * The footer's row of question numbers. When it does not fit it slides with
 * no visible control: mouse wheel, drag with the mouse, or swipe; the faded
 * edges show there is more. The current question (`aria-current="step"`)
 * is kept in view.
 */
export function QuestionStrip({
  label,
  currentKey,
  children,
}: {
  label: string;
  currentKey: number;
  children: ReactNode;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const update = () => {
      const left = strip.scrollLeft > 1;
      const right =
        strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
      setOverflow((current) =>
        current.left === left && current.right === right
          ? current
          : { left, right },
      );
    };

    const onWheel = (event: WheelEvent) => {
      if (strip.scrollWidth <= strip.clientWidth) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      strip.scrollLeft += event.deltaY;
    };

    // Mouse drag; touch already swipes natively.
    let drag: { x: number; scroll: number; moved: boolean } | null = null;
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      if (strip.scrollWidth <= strip.clientWidth) return;
      drag = { x: event.clientX, scroll: strip.scrollLeft, moved: false };
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 5) return;
      if (!drag.moved) {
        drag.moved = true;
        strip.setPointerCapture(event.pointerId);
        strip.style.cursor = "grabbing";
      }
      strip.scrollLeft = drag.scroll - dx;
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!drag) return;
      if (drag.moved) {
        // A drag must not also press the number it ended on.
        const swallow = (click: MouseEvent) => {
          click.stopPropagation();
          click.preventDefault();
        };
        strip.addEventListener("click", swallow, { capture: true, once: true });
        window.setTimeout(
          () => strip.removeEventListener("click", swallow, true),
          0,
        );
        if (strip.hasPointerCapture(event.pointerId))
          strip.releasePointerCapture(event.pointerId);
        strip.style.cursor = "";
      }
      drag = null;
    };

    update();
    strip.addEventListener("scroll", update, { passive: true });
    strip.addEventListener("wheel", onWheel, { passive: false });
    strip.addEventListener("pointerdown", onPointerDown);
    strip.addEventListener("pointermove", onPointerMove);
    strip.addEventListener("pointerup", onPointerUp);
    strip.addEventListener("pointercancel", onPointerUp);
    const observer = new ResizeObserver(update);
    observer.observe(strip);
    if (strip.firstElementChild) observer.observe(strip.firstElementChild);
    return () => {
      strip.removeEventListener("scroll", update);
      strip.removeEventListener("wheel", onWheel);
      strip.removeEventListener("pointerdown", onPointerDown);
      strip.removeEventListener("pointermove", onPointerMove);
      strip.removeEventListener("pointerup", onPointerUp);
      strip.removeEventListener("pointercancel", onPointerUp);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const strip = stripRef.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!strip || !current) return;
    const stripBox = strip.getBoundingClientRect();
    const box = current.getBoundingClientRect();
    if (box.left < stripBox.left + 24 || box.right > stripBox.right - 24) {
      strip.scrollTo({
        left: strip.scrollLeft + box.left - stripBox.left - 96,
        behavior: "smooth",
      });
    }
  }, [currentKey]);

  const fade = (on: boolean) => (on ? "transparent" : "#000");

  return (
    <nav
      className="mx-auto flex max-w-[1440px] items-center gap-3 border-b border-border/70 px-4 py-2 sm:px-6 lg:mx-0 lg:min-w-0 lg:flex-1 lg:border-b-0 lg:px-0"
      aria-label={label}
    >
      <span className="shrink-0 text-xs font-bold text-foreground">
        Questions
      </span>
      <div
        ref={stripRef}
        className="scrollbar-none min-w-0 flex-1 touch-pan-x select-none overflow-x-auto overscroll-x-contain"
        style={{
          maskImage: `linear-gradient(to right, ${fade(overflow.left)}, #000 40px, #000 calc(100% - 40px), ${fade(overflow.right)})`,
        }}
      >
        <div className="flex w-max items-center gap-2 py-1">{children}</div>
      </div>
    </nav>
  );
}
