import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none",
  {
    variants: {
      variant: {
        primary:   "bg-gold-500 text-navy-900 hover:bg-gold-400 focus-visible:ring-gold-500",
        secondary: "bg-navy-100 text-navy-900 hover:bg-navy-200 dark:bg-navy-800 dark:text-white dark:hover:bg-navy-700",
        danger:    "bg-red-600 text-white hover:bg-red-500 focus-visible:ring-red-500",
        ghost:     "text-navy-700 hover:bg-navy-100 dark:text-navy-300 dark:hover:bg-navy-800",
        outline:   "border border-navy-200 dark:border-navy-700 bg-transparent hover:bg-navy-50 dark:hover:bg-navy-800",
        link:      "text-gold-500 underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        sm:  "h-8 px-3 text-xs",
        md:  "h-10 px-4",
        lg:  "h-12 px-6 text-base",
        xl:  "h-14 px-8 text-base",
        icon: "h-10 w-10 p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {loading && (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
        </svg>
      )}
      {children}
    </button>
  )
);
Button.displayName = "Button";
