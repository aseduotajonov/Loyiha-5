import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-center text-sm font-semibold leading-5 whitespace-normal transition-[background-color,border-color,color,box-shadow,filter,scale] duration-200 active:scale-[0.97] active:brightness-95 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover hover:shadow-md active:bg-[#123fc1]",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        dangerSolid: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-input bg-surface/70 text-foreground hover:border-primary/35 hover:bg-primary-subtle hover:text-primary",
        pricingContrast:
          "border border-white bg-surface text-foreground shadow-sm hover:border-[#e2e8f0] hover:bg-[#e2e8f0] hover:text-[#111827] active:border-[#cbd5e1] active:bg-[#cbd5e1] active:text-[#111827] focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827] disabled:border-[#cbd5e1] disabled:bg-[#cbd5e1] disabled:text-[#475569] disabled:opacity-100",
        secondary:
          "border border-border bg-surface/65 text-foreground hover:border-primary/30 hover:bg-white/85 hover:text-primary",
        ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
        dangerGhost: "text-destructive hover:bg-destructive-subtle hover:text-destructive",
        skillListening:
          "border border-transparent bg-gradient-to-r from-[#1f5fd1] to-[#2f6ff0] text-white shadow-[0_7px_18px_rgba(31,95,209,0.18)] hover:brightness-105",
        skillReading:
          "border border-transparent bg-gradient-to-r from-[#0e7049] to-[#0f7a52] text-white shadow-[0_7px_18px_rgba(15,122,82,0.16)] hover:brightness-105",
        skillWriting:
          "border border-transparent bg-gradient-to-r from-[#5b3bd6] to-[#7350ea] text-white shadow-[0_7px_18px_rgba(91,59,214,0.17)] hover:brightness-105",
        skillSpeaking:
          "border border-transparent bg-gradient-to-r from-[#b4500f] to-[#c2410c] text-white shadow-[0_7px_18px_rgba(180,80,15,0.16)] hover:brightness-105",
        skillMock:
          "border border-transparent bg-gradient-to-r from-[#17213f] to-[#33447a] text-white shadow-[0_7px_18px_rgba(23,33,63,0.18)] hover:brightness-105",
        link: "h-auto px-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-10 px-3 py-1.5",
        lg: "min-h-12 px-6 py-3 text-base",
        icon: "h-11 min-h-11 w-11 px-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";

    return (
      <Comp ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
