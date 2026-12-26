import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const field = "mt-1.5 h-12 w-full rounded-xl border border-line bg-bg px-3.5 text-[15px] text-fg outline-none placeholder:text-muted focus:border-brand";

// Asks a signed-out person for the two things the venue needs to reach them.
export function GuestSheet({ initial, busy, error, signInHref, onSubmit, onClose }: {
  initial: { name: string; phone: string }; busy: boolean; error: string; signInHref: string;
  onSubmit: (d: { name: string; phone: string }) => void; onClose: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <form
        role="dialog" aria-modal="true" aria-label="Your details"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSubmit({ name, phone }); }}
        className="w-full max-w-md rounded-t-3xl border border-line bg-card p-6 sm:rounded-3xl"
      >
        <h2 className="text-lg font-semibold">Your details</h2>
        <p className="mt-1 text-sm text-muted">The venue uses these to reach you about your booking.</p>
        <label className="mt-5 block text-sm font-medium">Name
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your name" required maxLength={60} />
        </label>
        <label className="mt-4 block text-sm font-medium">Phone number
          <input className={field} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder="03xx xxxxxxx" required />
        </label>
        {error && <p role="alert" className="mt-3 text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        <Button type="submit" className="mt-5 w-full" disabled={busy}>{busy ? "Please wait..." : "Request this slot"}</Button>
        <p className="mt-4 text-center text-sm text-muted">Have an account? <Link to={signInHref} className="font-medium text-fg underline">Sign in</Link></p>
      </form>
    </div>
  );
}
