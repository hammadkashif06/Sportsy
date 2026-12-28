import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

const root = () => document.documentElement;
const subscribe = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(root(), { attributes: true, attributeFilter: ["class"] });
  return () => mo.disconnect();
};
const isDark = () => root().classList.contains("dark");

function apply(next: boolean) {
  root().classList.toggle("dark", next);
  try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* ignore */ }
}

// Theme switch spreads out from the tapped button like ink (View Transitions API). Falls back to an instant switch.
function switchTheme(next: boolean, from?: { x: number; y: number }) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduce || !from) return apply(next);
  const { x, y } = from;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root().classList.add("vt");
  const t = doc.startViewTransition(() => flushSync(() => apply(next)));
  t.ready.then(() => root().animate(
    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
    { duration: 600, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" },
  )).catch(() => {});
  t.finished.finally(() => root().classList.remove("vt"));
}

export function useTheme() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  return {
    dark,
    toggle: (e?: React.MouseEvent) => {
      const b = (e?.currentTarget as HTMLElement | undefined)?.getBoundingClientRect();
      switchTheme(!isDark(), b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : undefined);
    },
  };
}
