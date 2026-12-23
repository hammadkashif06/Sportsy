export const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "venue";

const css = `
:root{--g:#0f7a4a;--g2:#e8f5ee;--ink:#14231b;--mut:#5b6b62;--line:#dbe5df}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);background:#f6f9f7}
header{background:#fff;border-bottom:1px solid var(--line);padding:12px 16px;display:flex;justify-content:space-between;align-items:center}
header a.logo{font-weight:800;color:var(--g);text-decoration:none;font-size:20px}
main{max-width:760px;margin:0 auto;padding:16px}
h1{font-size:24px;margin:8px 0 12px}h2{font-size:18px;margin:20px 0 8px}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px;margin:12px 0}
label{display:block;font-size:14px;font-weight:600;margin:12px 0 4px}
input,select,textarea{width:100%;padding:12px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:#fff}
.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.btn{display:inline-block;background:var(--g);color:#fff;border:0;border-radius:10px;padding:13px 18px;font-size:16px;font-weight:600;text-decoration:none;cursor:pointer}
.btn.alt{background:var(--g2);color:var(--g)}
.muted{color:var(--mut);font-size:14px}.pill{display:inline-block;background:var(--g2);color:var(--g);border-radius:99px;padding:3px 10px;font-size:13px;font-weight:600;margin-right:6px}
.gallery{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px;padding:0 16px}
.gallery img{height:240px;border-radius:12px;scroll-snap-align:start;flex:0 0 auto;max-width:90%;object-fit:cover}
.banner{background:var(--g2);border:1px solid var(--g);color:var(--g);border-radius:12px;padding:12px;margin:8px 0;font-weight:600}
.thumbs{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.thumbs img{height:70px;border-radius:8px}
table{width:100%;border-collapse:collapse}td{padding:6px 0;border-bottom:1px solid var(--line);font-size:15px}
`;

export function layout(title: string, body: string, user?: { name: string } | null) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head><body>
<header><a class="logo" href="/">Sportsy</a><span class="muted">${user ? esc(user.name) : `<a href="/signin">Sign in</a>`}</span></header>
<main>${body}</main></body></html>`;
}
