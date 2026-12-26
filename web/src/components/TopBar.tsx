import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";

interface Me { name: string }

// Desktop header. On mobile each page draws its own overlay buttons.
export function TopBar({ className = "" }: { className?: string }) {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    fetch("/api/me").then((r) => (r.ok ? r.json() : null)).then((d) => setMe(d?.user ?? null)).catch(() => {});
  }, []);
  return (
    <header className={`items-center justify-between py-5 ${className}`}>
      <Link to="/" aria-label="Sportsy home"><Logo /></Link>
      <div className="flex items-center gap-3">
        <Link to="/bookings" className="hidden px-2 text-sm font-medium text-muted hover:text-fg sm:inline">My bookings</Link>
        <ThemeToggle />
        {me ? (
          <Link to="/settings" aria-label="Settings" className="flex h-9 items-center gap-2 rounded-full border border-line bg-card pl-1 pr-3.5 text-sm font-medium">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-semibold text-bg dark:bg-sel dark:text-brand">{me.name.slice(0, 1).toUpperCase()}</span>
            {me.name.split(" ")[0]}
          </Link>
        ) : (
          <Button asChild variant="outline" className="h-9 px-4 text-sm"><a href="/signin">Sign in</a></Button>
        )}
      </div>
    </header>
  );
}
