import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopBar } from "@/components/TopBar";
import { cn } from "@/lib/utils";

// Standard frame for app pages: desktop top bar, mobile back + title header, centered column.
export function PageFrame({ title, subtitle, back, tab, width = "max-w-3xl", actions, children }: {
  title: string; subtitle?: string; back?: string; tab?: boolean; width?: string; actions?: React.ReactNode; children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const goBack = () => (back ? navigate(back) : history.length > 1 ? navigate(-1) : navigate("/"));
  return (
    <div className="themed min-h-dvh bg-bg pb-6 text-fg lg:pb-12">
      <div className="sticky top-0 z-20 border-b border-line/60 bg-bg/85 backdrop-blur-md">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <TopBar className="hidden lg:flex" />
          <div className={cn("mx-auto w-full", width)}>
            <header className="flex items-center gap-2.5 py-2.5 lg:pt-1 lg:pb-3">
              {!tab && <Button variant="outline" size="icon" aria-label="Back" onClick={goBack}><ArrowLeft size={16} /></Button>}
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-[15px] font-semibold leading-tight lg:text-xl">{title}</h1>
                {subtitle && <p className="truncate text-xs leading-tight text-muted">{subtitle}</p>}
              </div>
              {actions}
              <span className="lg:hidden"><ThemeToggle /></span>
            </header>
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className={cn("mx-auto w-full", width)}>
          {children}
        </div>
      </div>
    </div>
  );
}

export const fieldClass = "mt-1.5 h-10 w-full rounded-xl border border-line bg-card px-3.5 text-sm text-fg outline-none placeholder:text-muted focus:border-brand";

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rounded-2xl border border-line bg-card p-3.5", className)}>{children}</div>;
}

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={cn("h-8 shrink-0 rounded-full border px-3 text-[13px] font-medium", on ? "border-[var(--pick-stroke)] bg-[var(--pick-fill)] text-[var(--pick-fg)]" : "border-line bg-card text-fg")}>
      {children}
    </button>
  );
}

export function useRequireSignIn() {
  // Redirects signed-out visitors to the sign-in page, then back here.
  return () => { location.replace("/signin"); };
}
