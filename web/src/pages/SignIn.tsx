import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarCheck, Loader2, MapPin, Wallet } from "lucide-react";
import { Logo } from "@/components/Logo";
import { PitchArt } from "@/components/PitchArt";
import { GoogleIcon } from "@/components/GoogleIcon";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const FEATURES = [
  { Icon: MapPin, text: "Search venues by area and sport" },
  { Icon: CalendarCheck, text: "See live availability, book months ahead" },
  { Icon: Wallet, text: "Pay the venue directly, no hidden fees" },
];

const input = "mt-1.5 h-12 w-full rounded-xl border border-line bg-card px-3.5 text-[15px] text-fg outline-none placeholder:text-muted focus:border-brand";

export function SignIn() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup">(params.get("mode") === "signup" ? "signup" : "signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("error") ? "Google sign-in did not complete. Please try again." : "");
  const [f, setF] = useState({ name: "", username: "", email: "", password: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.value }));

  // Sent here from a booking page: remember it so /me can send the person back after sign-in.
  const next = params.get("next");
  const rememberNext = () => {
    if (next && (next.startsWith("/v/") || next === "/owner/venues/new")) document.cookie = `sportsy_next=${encodeURIComponent(next)}; path=/; max-age=600; samesite=lax`;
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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      rememberNext();
      const signup = mode === "signup";
      const r = await fetch(`/api/auth/${signup ? "sign-up" : "sign-in"}/email`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(signup ? { name: f.name.trim(), username: f.username, email: f.email.trim(), password: f.password } : { email: f.email.trim(), password: f.password }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.message || (signup ? "Could not create your account." : "Wrong email or password."));
      }
      location.href = "/me";
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.");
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
          <h2 className="text-[28px] font-semibold tracking-tight">{mode === "signin" ? "Welcome back" : "Create your account"}</h2>
          <p className="mt-2 text-[15px] text-muted">{mode === "signin" ? "Sign in to see all your bookings." : "Keep every booking in one place, or open your own venue."}</p>

          <button
            type="button"
            onClick={continueWithGoogle}
            disabled={busy}
            className="mt-7 flex h-[52px] w-full items-center justify-center gap-3 rounded-2xl border border-line bg-card text-[15px] font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-70"
          >
            {busy ? <Loader2 size={20} className="animate-spin" /> : <GoogleIcon className="h-5 w-5" />}
            Continue with Google
          </button>

          <div className="my-6 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or with email<span className="h-px flex-1 bg-line" /></div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "signup" && (
              <>
                <label className="block text-sm font-medium">Full name
                  <input className={input} value={f.name} onChange={set("name")} autoComplete="name" required maxLength={60} placeholder="Your name" />
                </label>
                <label className="block text-sm font-medium">Username
                  <input className={input} value={f.username} onChange={set("username")} autoComplete="username" required minLength={3} maxLength={21} placeholder="e.g. ali_khan" autoCapitalize="none" spellCheck={false} />
                </label>
              </>
            )}
            <label className="block text-sm font-medium">Email
              <input className={input} type="email" value={f.email} onChange={set("email")} autoComplete="email" required placeholder="you@example.com" />
            </label>
            <label className="block text-sm font-medium">Password
              <input className={input} type="password" value={f.password} onChange={set("password")} autoComplete={mode === "signin" ? "current-password" : "new-password"} required minLength={mode === "signup" ? 8 : 1} placeholder={mode === "signup" ? "At least 8 characters" : "Your password"} />
            </label>
            <Button type="submit" className="w-full" disabled={busy}>{busy ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}</Button>
          </form>

          <p role="alert" className={cn("mt-3 min-h-5 text-sm text-red-500", !error && "hidden")}>{error}</p>
          <p className="mt-5 text-center text-sm text-muted">
            {mode === "signin" ? "New to Sportsy? " : "Already have an account? "}
            <button type="button" className="font-medium text-fg underline" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}>
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
