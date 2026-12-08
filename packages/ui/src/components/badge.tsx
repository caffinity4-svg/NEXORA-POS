import { cn } from "../lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium border",
  {
    variants: {
      variant: {
        default:  "bg-navy-100 text-navy-700 border-navy-200",
        success:  "bg-emerald-50 text-emerald-700 border-emerald-200",
        warning:  "bg-amber-50 text-amber-700 border-amber-200",
        danger:   "bg-red-50 text-red-700 border-red-200",
        info:     "bg-blue-50 text-blue-700 border-blue-200",
        gold:     "bg-gold-50 text-gold-700 border-gold-200",
        outline:  "bg-transparent text-current border-current",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
