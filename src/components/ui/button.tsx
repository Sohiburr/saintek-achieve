import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#18181B] text-white hover:bg-[#27272A]",
        emerald:
          "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
        destructive:
          "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
        outline:
          "border border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50 hover:border-zinc-300",
        secondary:
          "border border-zinc-200 bg-[#FAFAFA] text-[#09090B] hover:bg-zinc-100",
        ghost: "text-[#71717A] hover:bg-zinc-100 hover:text-[#09090B]",
        link: "text-[#09090B] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-3.5 py-2",
        sm: "h-8 rounded-md px-2.5 text-xs",
        lg: "h-10 rounded-md px-5 text-sm",
        icon: "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
