import { ChevronDown, Search } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

const field =
  "w-full rounded-md border border-border/70 bg-surface text-text placeholder:text-text-tertiary outline-none transition-colors hover:border-border focus:border-primary";

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input className={cn(field, "h-12 px-4", className)} {...rest} />;
}

export function Textarea({ className, ...rest }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, "min-h-24 px-4 py-3", className)} {...rest} />;
}

export function SearchInput({ className, ...rest }: ComponentProps<"input">) {
  return (
    <div className={cn("relative", className)}>
      <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-tertiary" />
      <Input type="search" className="pl-11" {...rest} />
    </div>
  );
}

export function Select({ className, children, ...rest }: ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select className={cn(field, "h-12 appearance-none pl-4 pr-10")} {...rest}>
        {children}
      </select>
      <ChevronDown size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-text-tertiary" />
    </div>
  );
}

/** Libellé + champ, espacement 8 px. */
export function Label({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="flex items-baseline justify-between gap-2 text-small font-medium text-text-secondary">
        {label}
        {hint && <span className="text-text-tertiary">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
