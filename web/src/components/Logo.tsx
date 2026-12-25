import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8", className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <circle cx="16" cy="16" r="8" fill="none" stroke="var(--logo-fg, #fff)" strokeWidth="1.8" />
      <path d="M10.6 11.2c2.2 2.4 2.2 7.2 0 9.6M21.4 11.2c-2.2 2.4-2.2 7.2 0 9.6" fill="none" stroke="var(--logo-fg, #fff)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-xl font-semibold tracking-tight", className)}>
      <LogoMark className={light ? "text-white [--logo-fg:#143325]" : "text-brand [--logo-fg:var(--bg)]"} />
      Sportsy
    </span>
  );
}
