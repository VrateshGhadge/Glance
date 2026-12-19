import type { ComponentProps } from "react";
import { cn } from "../../lib/utils";

// shadcn/ui Input with the native search and calendar behavior of the design.
export function Input({ className, type, ...props }: ComponentProps<"input">) {
  return <input data-slot="input" type={type} className={cn("control min-w-0 placeholder:text-faint disabled:opacity-50", className)} {...props} />;
}
