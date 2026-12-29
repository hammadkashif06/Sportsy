import { Link, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { CalendarCheck, Home, Search, Store, User } from "lucide-react";
import { useMe } from "@/lib/me";

type Tab = { to: string; label: string; Icon: typeof Home; match: (p: string) => boolean };

export function useTabs(): Tab[] {
  const me = useMe();
  const tabs: Tab[] = [
    { to: "/", label: "Home", Icon: Home, match: (p) => p === "/" },
    { to: "/search", label: "Search", Icon: Search, match: (p) => p.startsWith("/search") },
    { to: "/bookings", label: "Bookings", Icon: CalendarCheck, match: (p) => p.startsWith("/bookings") },
  ];
  if (me?.hasVenue) tabs.push({ to: "/owner", label: "Venues", Icon: Store, match: (p) => p.startsWith("/owner") });
  tabs.push({ to: me === null ? "/signin" : "/settings", label: me === null ? "Sign in" : "Account", Icon: User, match: (p) => p.startsWith("/settings") || p.startsWith("/username") || p.startsWith("/signin") });
  return tabs;
}

const spring = { type: "spring", stiffness: 520, damping: 38, mass: 0.8 } as const;

// Phone: fixed bar at the bottom with a highlight that slides between tabs.
export function BottomTabs() {
  const { pathname } = useLocation();
  const tabs = useTabs();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto flex max-w-md items-stretch px-2 pt-1 pb-1">
        {tabs.map(({ to, label, Icon, match }) => {
          const on = match(pathname);
          return (
            <li key={to} className="flex-1">
              <Link to={to} aria-current={on ? "page" : undefined} className="flex flex-col items-center gap-0.5 py-0.5 text-[11px] font-medium">
                <span className="relative flex h-7 w-12 items-center justify-center">
                  {on && <motion.span layoutId="tab-pill" transition={spring} className="absolute inset-0 rounded-full bg-[var(--pick-fill)]" />}
                  <Icon size={18} strokeWidth={on ? 2.3 : 1.9} className={`relative ${on ? "text-[var(--pick-fg)]" : "text-muted"}`} />
                </span>
                <span className={on ? "text-fg" : "text-muted"}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// Desktop: rounded tabs with a soft highlight that slides between them.
export function TopTabs() {
  const { pathname } = useLocation();
  const tabs = useTabs();
  return (
    <nav aria-label="Main" className="hidden rounded-full border border-line bg-card/60 p-0.5 backdrop-blur lg:flex">
      {tabs.map(({ to, label, Icon, match }) => {
        const on = match(pathname);
        return (
          <Link key={to} to={to} aria-current={on ? "page" : undefined} className={`relative flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium ${on ? "text-fg" : "text-muted hover:text-fg"}`}>
            {on && <motion.span layoutId="top-pill" transition={spring} className="absolute inset-0 rounded-full border border-line bg-bg/80 shadow-sm" />}
            <Icon size={15} className="relative" /><span className="relative">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
