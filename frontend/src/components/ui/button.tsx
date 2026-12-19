import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "../../lib/utils";

// shadcn/ui Button, styled with the dashboard's two control variants.
const buttonVariants = cva("inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-frame disabled:cursor-default disabled:opacity-50", {
  variants: {
    variant: {
      control: "h-8 bg-panel px-2.5 text-[13px] text-ink hover:bg-hover",
      segment: "h-7 bg-transparent px-3 text-xs text-muted hover:bg-hover aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-canvas",
    },
  },
  defaultVariants: { variant: "control" },
});

export function Button({
  asChild = false, className, type = "button", variant, ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return <Component data-slot="button" type={asChild ? undefined : type} className={cn(buttonVariants({ variant }), className)} {...props} />;
}
