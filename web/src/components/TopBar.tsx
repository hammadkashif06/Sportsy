import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopTabs } from "@/components/Tabs";
import { useMe } from "@/lib/me";

// Desktop header: logo, tabs, theme and account. On phones each page draws its own header and the bottom tabs are used.
export function TopBar({ className = "" }: { className?: string }) {
  const me = useMe();
  return (
    <header className={`sticky top-0 z-30 items-center justify-between gap-4 py-2.5 before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:border-b before:border-line/60 before:bg-bg/85 before:backdrop-blur-md ${className}`}>
      <Link to="/" aria-label="Sportsy home"><Logo /></Link>
      <TopTabs />
      <div className="flex items-center gap-2">
        <ThemeToggle />
        {me && (
          <Link to="/settings" aria-label="Account" className="flex h-8 items-center gap-2 rounded-full border border-line bg-card pl-0.5 pr-3 text-[13px] font-medium">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-bg dark:bg-sel dark:text-brand">{me.name.slice(0, 1).toUpperCase()}</span>
            {me.name.split(" ")[0]}
          </Link>
        )}
      </div>
    </header>
  );
}
