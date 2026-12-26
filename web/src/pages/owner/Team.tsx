import { useCallback, useEffect, useState } from "react";
import { Check, Plus, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, fieldClass } from "@/components/PageFrame";

interface Role { id: string; name: string; permissions: string[]; isOwner: boolean }
interface TeamData {
  me: string; permissions: { key: string; label: string }[];
  members: { userId: string; name: string; username: string | null; roleId: string; role: string; isOwner: boolean }[];
  roles: Role[]; pending: { id: string; username: string; name: string; role: string }[];
}

const send = (url: string, method: string, body?: unknown) =>
  fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });

function RoleEditor({ role, perms, onSave, onCancel, onDelete }: {
  role: Partial<Role>; perms: TeamData["permissions"]; onSave: (name: string, p: string[]) => void; onCancel: () => void; onDelete?: () => void;
}) {
  const [name, setName] = useState(role.name ?? "");
  const [sel, setSel] = useState<string[]>(role.permissions ?? []);
  const toggle = (k: string) => setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  return (
    <div className="mt-3 rounded-xl border border-line bg-bg p-4">
      <label className="block text-sm font-medium">Role name<input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="e.g. Front desk" /></label>
      <div className="mt-4 space-y-2.5">
        {perms.map((p) => (
          <label key={p.key} className="flex cursor-pointer items-center gap-3 text-sm">
            <span className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${sel.includes(p.key) ? "border-brand bg-brand text-bg dark:bg-transparent dark:text-brand" : "border-line"}`}>{sel.includes(p.key) && <Check size={13} strokeWidth={3} />}</span>
            <input type="checkbox" className="sr-only" checked={sel.includes(p.key)} onChange={() => toggle(p.key)} />{p.label}
          </label>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Button className="h-10 flex-1 px-3 text-sm" onClick={() => onSave(name, sel)} disabled={name.trim().length < 2}>Save role</Button>
        <Button variant="outline" className="h-10 px-4 text-sm" onClick={onCancel}>Cancel</Button>
        {onDelete && <Button variant="outline" size="icon" aria-label="Delete role" onClick={onDelete}><Trash2 size={16} /></Button>}
      </div>
    </div>
  );
}

export function Team({ slug }: { slug: string }) {
  const base = `/api/owner/venues/${slug}`;
  const [d, setD] = useState<TeamData | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [uname, setUname] = useState("");
  const [roleId, setRoleId] = useState("");
  const [editing, setEditing] = useState<string | "new" | null>(null);

  const load = useCallback(() => {
    fetch(`${base}/team`, { cache: "no-store" }).then((r) => r.json()).then((t: TeamData) => { setD(t); setRoleId((x) => x || t.roles.find((r) => !r.isOwner)?.id || ""); });
  }, [base]);
  useEffect(load, [load]);

  async function run(p: Promise<Response>, ok?: string) {
    const r = await p;
    setMsg(r.ok ? (ok ? { ok: true, t: ok } : null) : { ok: false, t: (await r.json().catch(() => ({}))).error ?? "Something went wrong." });
    load();
    return r.ok;
  }

  if (!d) return <p className="mt-6 text-sm text-muted">Loading...</p>;
  const assignable = d.roles.filter((r) => !r.isOwner);

  return (
    <div className="mt-5 space-y-4">
      <Card>
        <h2 className="flex items-center gap-2 text-base font-semibold"><UserPlus size={18} />Invite someone</h2>
        <p className="mt-1 text-sm text-muted">They need a Sportsy account. Ask for their username.</p>
        <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_180px_auto]" onSubmit={async (e) => { e.preventDefault(); if (await run(send(`${base}/invite`, "POST", { username: uname, roleId }), `Invitation sent to @${uname.replace(/^@/, "")}.`)) setUname(""); }}>
          <input className={`${fieldClass} !mt-0`} value={uname} onChange={(e) => setUname(e.target.value)} placeholder="@username" autoCapitalize="none" spellCheck={false} required />
          <select className={`${fieldClass} !mt-0`} value={roleId} onChange={(e) => setRoleId(e.target.value)} aria-label="Role">{assignable.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          <Button type="submit" className="h-12">Send invite</Button>
        </form>
        {msg && <p role="status" className="mt-3 text-sm" style={{ color: msg.ok ? "var(--brand)" : "var(--danger)" }}>{msg.t}</p>}
      </Card>

      <Card>
        <h2 className="text-base font-semibold">Team</h2>
        <ul className="mt-3 divide-y divide-line">
          {d.members.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center gap-3 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tag text-sm font-semibold text-tag-fg">{m.name.slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{m.name}{m.userId === d.me ? " (you)" : ""}</span><span className="block truncate text-sm text-muted">{m.username ? `@${m.username}` : "No username yet"}</span></span>
              {m.isOwner ? <span className="rounded-full bg-tag px-3 py-1 text-xs font-medium text-tag-fg">Owner</span> : (
                <>
                  <select className="h-10 rounded-xl border border-line bg-card px-2 text-sm" value={m.roleId} aria-label={`Role of ${m.name}`} onChange={(e) => run(send(`${base}/members/${m.userId}`, "POST", { roleId: e.target.value }))}>{assignable.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
                  <Button variant="outline" size="icon" aria-label={`Remove ${m.name}`} onClick={() => confirm(`Remove ${m.name} from the team?`) && run(send(`${base}/members/${m.userId}`, "DELETE"))}><Trash2 size={16} /></Button>
                </>
              )}
            </li>
          ))}
        </ul>
        {d.pending.length > 0 && (
          <>
            <h3 className="mt-4 text-sm font-semibold text-muted">Waiting for a reply</h3>
            <ul className="mt-1 divide-y divide-line">
              {d.pending.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3 text-sm"><span className="min-w-0 flex-1 truncate">@{p.username} · {p.role}</span><Button variant="outline" className="h-9 px-3 text-sm" onClick={() => run(send(`${base}/invite/${p.id}`, "DELETE"))}>Cancel</Button></li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between"><h2 className="text-base font-semibold">Roles</h2><Button variant="outline" className="h-9 px-3 text-sm" onClick={() => setEditing("new")}><Plus size={15} className="mr-1" />New role</Button></div>
        <p className="mt-1 text-sm text-muted">Choose what each role can do. You can edit the built-in ones too.</p>
        <ul className="mt-3 divide-y divide-line">
          {d.roles.map((r) => (
            <li key={r.id} className="py-3">
              <div className="flex items-center gap-3">
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium">{r.name}</span><span className="block text-sm text-muted">{r.isOwner ? "Everything. Can't be changed." : r.permissions.length ? d.permissions.filter((p) => r.permissions.includes(p.key)).map((p) => p.label).join(", ") : "No permissions"}</span></span>
                {!r.isOwner && <Button variant="outline" className="h-9 px-3 text-sm" onClick={() => setEditing(editing === r.id ? null : r.id)}>Edit</Button>}
              </div>
              {editing === r.id && <RoleEditor role={r} perms={d.permissions} onCancel={() => setEditing(null)}
                onSave={async (n, p) => { if (await run(send(`${base}/roles/${r.id}`, "PUT", { name: n, permissions: p }))) setEditing(null); }}
                onDelete={async () => { if (confirm(`Delete the ${r.name} role?`) && (await run(send(`${base}/roles/${r.id}`, "DELETE")))) setEditing(null); }} />}
            </li>
          ))}
        </ul>
        {editing === "new" && <RoleEditor role={{}} perms={d.permissions} onCancel={() => setEditing(null)} onSave={async (n, p) => { if (await run(send(`${base}/roles`, "POST", { name: n, permissions: p }))) setEditing(null); }} />}
      </Card>
    </div>
  );
}
