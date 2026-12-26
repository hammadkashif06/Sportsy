import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";

// First sign-in with Google: pick the username other people will use to invite you.
export function UsernamePage() {
  const [value, setValue] = useState("");
  const [state, setState] = useState<{ ok: boolean; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/me").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d?.user) location.replace("/signin");
      else if (d.user.username) location.replace("/me");
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const u = value.trim().replace(/^@/, "").toLowerCase();
    if (!u) return setState(null);
    const t = setTimeout(() => {
      fetch(`/api/username/check?u=${encodeURIComponent(u)}`).then((r) => r.json()).then((d) => setState(d.ok ? { ok: true, msg: "Available" } : { ok: false, msg: d.reason })).catch(() => {});
    }, 350);
    return () => clearTimeout(t);
  }, [value]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await fetch("/api/username", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: value }) });
    if (r.ok) return location.replace("/me");
    setError((await r.json().catch(() => ({}))).error ?? "Could not save. Please try again.");
    setBusy(false);
  }

  return (
    <div className="themed flex min-h-dvh flex-col bg-bg px-5 pb-8 pt-5 text-fg sm:px-8">
      <header className="flex items-center justify-between"><Logo /><ThemeToggle /></header>
      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
        <h1 className="text-[28px] font-semibold tracking-tight">Choose a username</h1>
        <p className="mt-2 text-[15px] text-muted">Venue owners use it to invite you to their team. You can't change it later.</p>
        <form onSubmit={save} className="mt-7">
          <label className="block text-sm font-medium">Username
            <input
              className="mt-1.5 h-12 w-full rounded-xl border border-line bg-card px-3.5 text-[15px] text-fg outline-none placeholder:text-muted focus:border-brand"
              value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. ali_khan" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={21} autoFocus required
            />
          </label>
          <p className="mt-2 min-h-5 text-sm" style={{ color: state ? (state.ok ? "var(--brand)" : "var(--danger)") : undefined }}>{state?.msg ?? "3 to 20 letters, numbers or underscore."}</p>
          <Button type="submit" className="mt-4 w-full" disabled={busy || !state?.ok}>{busy ? <Loader2 className="animate-spin" size={18} /> : "Continue"}</Button>
          {error && <p role="alert" className="mt-3 text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        </form>
      </main>
    </div>
  );
}
