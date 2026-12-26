import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopBar } from "@/components/TopBar";
import { cn } from "@/lib/utils";

// Standard frame for app pages: desktop top bar, mobile back + title header, centered column.
export function PageFrame({ title, subtitle, back, width = "max-w-3xl", actions, children }: {
  title: string; subtitle?: string; back?: string; width?: string; actions?: React.ReactNode; children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const goBack = () => (back ? navigate(back) : history.length > 1 ? navigate(-1) : navigate("/"));
  return (
    <div className="themed min-h-dvh bg-bg pb-16 text-fg">
      <div className={cn("mx-auto w-full px-4 sm:px-6 lg:px-8", width)}>
        <TopBar className="hidden lg:flex" />
        <header className="flex items-center gap-3 pt-[18px] lg:pt-2">
          <Button variant="outline" size="icon" aria-label="Back" onClick={goBack}><ArrowLeft size={18} /></Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold lg:text-2xl">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted lg:text-sm">{subtitle}</p>}
          </div>
          {actions}
          <span className="lg:hidden"><ThemeToggle /></span>
        </header>
        {children}
      </div>
    </div>
  );
}

export const fieldClass = "mt-1.5 h-12 w-full rounded-xl border border-line bg-card px-3.5 text-[15px] text-fg outline-none placeholder:text-muted focus:border-brand";

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rounded-2xl border border-line bg-card p-4 sm:p-5", className)}>{children}</div>;
}

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={cn("h-10 shrink-0 rounded-full border px-4 text-sm font-medium", on ? "border-[var(--pick-stroke)] bg-[var(--pick-fill)] text-[var(--pick-fg)]" : "border-line bg-card text-fg")}>
      {children}
    </button>
  );
}

export function useRequireSignIn() {
  // Redirects signed-out visitors to the sign-in page, then back here.
  return () => { location.replace("/signin"); };
}
