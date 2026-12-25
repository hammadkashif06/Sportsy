import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// shadcn/ui style button, mapped to Sportsy tokens.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-[14px] font-semibold transition-opacity disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
  {
    variants: {
      variant: {
        cta: "bg-cta text-cta-fg hover:opacity-90",
        outline: "border border-line bg-card text-fg hover:opacity-90",
        ghost: "text-fg hover:bg-card",
      },
      size: { default: "h-12 px-6 text-[15px]", icon: "h-9 w-9 rounded-full" },
    },
    defaultVariants: { variant: "cta", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
  },
);
Button.displayName = "Button";
