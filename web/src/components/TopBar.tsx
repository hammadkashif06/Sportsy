import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopTabs } from "@/components/Tabs";
import { useMe } from "@/lib/me";

// Desktop header: one rounded bar with logo, tabs, theme and account. On phones the bottom tabs are used.
export function TopBar({ className = "", inset = false }: { className?: string; inset?: boolean }) {
  const me = useMe();
  return (
    <div className={`sticky top-0 z-30 hidden py-3 lg:block ${className.replace(/hidden|lg:flex/g, "")}`}>
      <header className={`flex items-center justify-between gap-4 rounded-full border border-line bg-card/85 py-1.5 pl-4 pr-1.5 shadow-sm backdrop-blur-md ${inset ? "mx-auto w-[calc(100%-4rem)] max-w-[68rem]" : ""}`}>
        <Link to="/" aria-label="Sportsy home"><Logo className="!text-lg" /></Link>
        <TopTabs />
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          {me && (
            <Link to="/settings" aria-label="Account" className="flex h-8 items-center gap-2 rounded-full border border-line bg-bg pl-0.5 pr-3 text-[13px] font-medium">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-bg dark:bg-sel dark:text-brand">{me.name.slice(0, 1).toUpperCase()}</span>
              {me.name.split(" ")[0]}
            </Link>
          )}
        </div>
      </header>
    </div>
  );
}
