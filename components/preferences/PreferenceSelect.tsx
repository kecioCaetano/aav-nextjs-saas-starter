import type { ComponentProps } from 'react';

/** A native select, which phones open as their own full-size picker. */
export function PreferenceSelect(props: ComponentProps<'select'>) {
  return (
    <select
      {...props}
      className="focus-ring h-10 cursor-pointer rounded-sm border border-field-border bg-card px-2 text-sm font-semibold text-label transition-[color,border-color] hover:border-heading hover:text-heading disabled:opacity-50"
    />
  );
}
