import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopBar } from "@/components/TopBar";

export interface Summary { label: string; value: string; action: string; onAction: () => void; disabled?: boolean; busy?: boolean }

// Shared frame for the booking screens: back + title header, content, and the summary
// (sticky bottom bar on phones and tablets, side card on desktop).
export function BookingShell({ title, subtitle, onBack, summary, venueName, children }: {
  title: string; subtitle?: string; onBack: () => void; summary: Summary; venueName?: string; children: React.ReactNode;
}) {
  const cta = (cls = "") => (
    <Button className={cls} disabled={summary.disabled || summary.busy} onClick={summary.onAction}>{summary.busy ? "Please wait..." : summary.action}</Button>
  );
  return (
    <div className="themed min-h-dvh bg-bg pb-28 text-fg lg:pb-16">
      <div className="mx-auto w-full max-w-5xl lg:px-8">
        <TopBar className="hidden lg:flex" />
        <header className="flex items-center gap-3 px-4 pt-[18px] sm:px-6 lg:px-0 lg:pt-2">
          <Button variant="outline" size="icon" aria-label="Back" onClick={onBack}><ArrowLeft size={18} /></Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[15px] font-semibold lg:text-xl">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted lg:mt-0.5 lg:text-sm">{subtitle}</p>}
          </div>
          <div className="lg:hidden"><ThemeToggle /></div>
        </header>

        <div className="mt-4 lg:mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
          <main className="px-3 sm:px-6 lg:px-0">{children}</main>
          <aside className="hidden lg:block">
            <div className="sticky top-6 rounded-3xl border border-line bg-card p-6">
              {venueName && <p className="text-sm text-muted">{venueName}</p>}
              <p className="mt-3 text-xs text-muted">{summary.label}</p>
              <p className="mt-0.5 min-h-7 text-lg font-semibold leading-snug">{summary.value}</p>
              {cta("mt-5 w-full")}
            </div>
          </aside>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0"><div className="text-xs text-muted">{summary.label}</div><div className="truncate text-base font-semibold">{summary.value}</div></div>
          {cta("shrink-0")}
        </div>
      </div>
    </div>
  );
}

export function PageMessage({ children }: { children: React.ReactNode }) {
  return <div className="themed grid min-h-dvh place-items-center bg-bg p-8 text-center text-muted">{children}</div>;
}
