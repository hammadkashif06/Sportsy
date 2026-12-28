import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopTabs } from "@/components/Tabs";
import { useMe } from "@/lib/me";

// Desktop header: logo, tabs, theme and account. On phones each page draws its own header and the bottom tabs are used.
export function TopBar({ className = "" }: { className?: string }) {
  const me = useMe();
  return (
    <header className={`items-center justify-between gap-4 py-4 ${className}`}>
      <Link to="/" aria-label="Sportsy home"><Logo /></Link>
      <TopTabs />
      <div className="flex items-center gap-2.5">
        <ThemeToggle />
        {me && (
          <Link to="/settings" aria-label="Account" className="flex h-9 items-center gap-2 rounded-full border border-line bg-card pl-1 pr-3.5 text-sm font-medium">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-semibold text-bg dark:bg-sel dark:text-brand">{me.name.slice(0, 1).toUpperCase()}</span>
            {me.name.split(" ")[0]}
          </Link>
        )}
      </div>
    </header>
  );
}
