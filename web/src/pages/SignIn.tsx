import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Building2, CalendarCheck, Check, Loader2, MapPin, Search, Wallet } from "lucide-react";
import { Logo } from "@/components/Logo";
import { PitchArt } from "@/components/PitchArt";
import { GoogleIcon } from "@/components/GoogleIcon";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

type Role = "customer" | "owner";

const ROLES: { value: Role; title: string; text: string; Icon: typeof Search }[] = [
  { value: "customer", title: "I want to book a venue", text: "Find grounds and indoor halls near you and book a slot.", Icon: Search },
  { value: "owner", title: "I own a venue", text: "Get your own page, manage bookings and see your earnings.", Icon: Building2 },
];

const FEATURES = [
  { Icon: MapPin, text: "Search venues by area and sport" },
  { Icon: CalendarCheck, text: "See live availability, book months ahead" },
  { Icon: Wallet, text: "Pay the venue directly, no hidden fees" },
];

export function SignIn() {
  const [params] = useSearchParams();
  const [role, setRole] = useState<Role>(params.get("role") === "owner" ? "owner" : "customer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("error") ? "Google sign-in did not complete. Please try again." : "");

  // Sent here from a booking page: remember it so /me can send the person back after sign-in.
  const next = params.get("next");
  const rememberNext = () => {
    if (next && next.startsWith("/v/")) document.cookie = `sportsy_next=${encodeURIComponent(next)}; path=/; max-age=600; samesite=lax`;
  };

  useEffect(() => {
    rememberNext();
    fetch("/api/me").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.user) location.replace("/me"); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function continueWithGoogle() {
    setBusy(true);
    setError("");
    try {
      document.cookie = `sportsy_role=${role}; path=/; max-age=600; samesite=lax`;
      rememberNext();
      const r = await fetch("/api/auth/sign-in/social", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider: "google", callbackURL: "/me", errorCallbackURL: "/signin?error=1" }),
      });
      const d = await r.json();
      if (!d.url) throw new Error();
      location.href = d.url;
    } catch {
      setError("We could not reach Google. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <div className="themed min-h-dvh bg-bg text-fg lg:grid lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
      {/* Brand panel (desktop) */}
      <aside className="relative hidden overflow-hidden bg-[#143325] p-12 dark:bg-[#19191A] text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <PitchArt className="pointer-events-none absolute -right-48 top-1/2 h-[720px] w-[720px] -translate-y-1/2" />
        <Logo light />
        <div className="relative max-w-md">
          <h1 className="text-[44px] font-semibold leading-[1.08] tracking-tight xl:text-5xl">Book your next match in minutes.</h1>
          <p className="mt-5 text-lg leading-relaxed text-white/70">Cricket grounds and indoor halls across Karachi, one tap from a free slot.</p>
        </div>
        <ul className="relative space-y-4">
          {FEATURES.map(({ Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-[15px] text-white/85">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10"><Icon size={18} /></span>
              {text}
            </li>
          ))}
        </ul>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 pb-8 pt-5 sm:px-8 lg:min-h-0">
        <header className="flex items-center justify-between lg:justify-end">
          <Logo className="lg:hidden" />
          <ThemeToggle />
        </header>

        {/* Brand banner (mobile and tablet) */}
        <div className="relative mx-auto mt-6 w-full max-w-[420px] overflow-hidden rounded-3xl bg-[#143325] p-6 dark:bg-[#19191A] text-white lg:hidden">
          <PitchArt className="pointer-events-none absolute -right-16 -top-10 h-56 w-56" />
          <p className="relative max-w-[16rem] text-2xl font-semibold leading-tight tracking-tight">Book your next match in minutes.</p>
          <p className="relative mt-2 max-w-[16rem] text-sm text-white/70">Cricket grounds and indoor halls across Karachi.</p>
        </div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col py-8 lg:justify-center">
          <h2 className="text-[28px] font-semibold tracking-tight">Welcome to Sportsy</h2>
          <p className="mt-2 text-[15px] text-muted">Sign in or create an account in a few seconds.</p>

          <fieldset className="mt-8">
            <legend className="mb-3 text-sm font-medium">How will you use Sportsy?</legend>
            <div className="grid gap-3">
              {ROLES.map(({ value, title, text, Icon }) => {
                const on = role === value;
                return (
                  <label
                    key={value}
                    className={cn(
                      "relative flex cursor-pointer items-start gap-4 rounded-2xl border-2 p-4 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand",
                      on ? "border-brand bg-sel" : "border-line bg-card hover:border-muted/50",
                    )}
                  >
                    <input type="radio" name="role" value={value} checked={on} onChange={() => setRole(value)} className="sr-only" />
                    <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", on ? "bg-brand text-bg dark:bg-sel dark:text-brand" : "bg-bg text-muted")}>
                      <Icon size={22} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{title}</span>
                      <span className="mt-0.5 block text-sm leading-snug text-muted">{text}</span>
                    </span>
                    <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2", on ? "border-brand bg-brand text-bg dark:bg-transparent dark:text-brand" : "border-line")}>
                      {on && <Check size={12} strokeWidth={3} />}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <button
            type="button"
            onClick={continueWithGoogle}
            disabled={busy}
            className="mt-6 flex h-[52px] w-full items-center justify-center gap-3 rounded-2xl border border-line bg-card text-[15px] font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-70"
          >
            {busy ? <Loader2 size={20} className="animate-spin" /> : <GoogleIcon className="h-5 w-5" />}
            {busy ? "Opening Google..." : "Continue with Google"}
          </button>

          <p role="alert" className={cn("mt-3 min-h-5 text-sm text-red-500", !error && "hidden")}>{error}</p>
          <p className="mt-4 text-center text-xs leading-relaxed text-muted">We only use your Google name and email to create your account.</p>
        </div>
      </main>
    </div>
  );
}
