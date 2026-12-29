import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronRight, LogOut, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageFrame } from "@/components/PageFrame";

interface Inv { id: string; venueName: string; role: string; by: string }
interface Me { name: string; email: string; username: string | null; hasVenue: boolean }

function Item({ Icon, title, text, to, href }: { Icon: typeof Store; title: string; text: string; to?: string; href?: string }) {
  const body = (
    <>
      <span className="flex h-10 w-11 shrink-0 items-center justify-center rounded-xl bg-tag text-tag-fg"><Icon size={22} /></span>
      <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{title}</span><span className="mt-0.5 block text-sm leading-snug text-muted">{text}</span></span>
      <ChevronRight size={18} className="shrink-0 text-muted" />
    </>
  );
  const cls = "flex items-center gap-4 rounded-2xl border border-line bg-card p-4 hover:border-muted/50";
  return to ? <Link to={to} className={cls}>{body}</Link> : <a href={href} className={cls}>{body}</a>;
}

export function SettingsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [busy, setBusy] = useState(false);
  const [invs, setInvs] = useState<Inv[]>([]);
  const loadInvs = () => fetch("/api/invitations").then((r) => r.json()).then((d) => setInvs(d.invitations)).catch(() => {});
  useEffect(() => { loadInvs(); }, []);
  async function answer(id: string, action: "accept" | "decline") {
    await fetch(`/api/invitations/${id}/${action}`, { method: "POST" });
    loadInvs();
    fetch("/api/me").then((r) => r.json()).then((d) => d?.user && setMe(d.user));
  }

  useEffect(() => {
    fetch("/api/me").then((r) => (r.ok ? r.json() : null)).then((d) => (!d?.user ? location.replace("/signin") : !d.user.username ? location.replace("/username") : setMe(d.user))).catch(() => {});
  }, []);

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {});
    location.href = "/";
  }

  return (
    <PageFrame title="Account" tab width="max-w-2xl">
        {!me ? <p className="mt-5 text-sm text-muted">Loading...</p> : (
          <>
            <div className="mt-4 flex items-center gap-4 rounded-2xl border border-line bg-card p-4">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand text-xl font-semibold text-bg dark:bg-sel dark:text-brand">{me.name.slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0"><p className="truncate text-base font-semibold">{me.name}</p><p className="truncate text-sm text-muted">@{me.username} · {me.email}</p></div>
            </div>

            {invs.map((i) => (
              <div key={i.id} className="mt-4 rounded-2xl border border-[var(--pick-stroke)] bg-[var(--pick-fill)] p-4">
                <p className="text-[15px] font-semibold">{i.by} invited you to {i.venueName}</p>
                <p className="mt-0.5 text-sm text-muted">Role: {i.role}</p>
                <div className="mt-3 flex gap-2"><Button className="h-10 flex-1 px-3 text-sm" onClick={() => answer(i.id, "accept")}>Accept</Button><Button variant="outline" className="h-10 flex-1 px-3 text-sm" onClick={() => answer(i.id, "decline")}>Decline</Button></div>
              </div>
            ))}

            <div className="mt-4 space-y-3">
              <Item Icon={CalendarDays} title="My bookings" text="Upcoming bookings and your full history." to="/bookings" />
              {me.hasVenue
                ? <Item Icon={Store} title="My venues" text="Manage your venues, bookings and team." to="/owner" />
                : <Item Icon={Store} title="Open a venue" text="List your hall or ground and start taking bookings." to="/owner/venues/new" />}
            </div>

            <Button variant="outline" className="mt-5 w-full" onClick={signOut} disabled={busy}><LogOut size={18} className="mr-2" />{busy ? "Signing out..." : "Sign out"}</Button>
          </>
        )}
    </PageFrame>
  );
}
