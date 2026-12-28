import { Outlet, useLocation } from "react-router-dom";
import { BottomTabs } from "@/components/Tabs";

// Pages where the bottom tabs would get in the way (booking flow, sign-in).
const NO_TABS = [/^\/v\//, /^\/signin/, /^\/username/, /^\/privacy/];

export function AppShell() {
  const { pathname } = useLocation();
  const tabs = !NO_TABS.some((r) => r.test(pathname));
  return (
    <div className={tabs ? "pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0" : ""}>
      <div key={pathname} className="page-enter"><Outlet /></div>
      {tabs && <BottomTabs />}
    </div>
  );
}
