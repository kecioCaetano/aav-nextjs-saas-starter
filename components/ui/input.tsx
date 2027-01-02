import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "focus-ring flex h-10 w-full min-w-0 rounded-sm border border-field-border bg-card px-3 text-base text-heading transition-[border-color] placeholder:text-hint hover:border-heading focus-visible:border-heading focus-visible:outline-offset-0 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger md:text-sm",
        className
      )}
      {...props}
    />
  );
}

export { Input };
