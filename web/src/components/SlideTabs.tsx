import { motion } from "motion/react";

// Segmented tabs with a highlight that slides to the chosen tab.
export function SlideTabs<T extends string>({ tabs, value, onChange, id }: { tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void; id: string }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-card/70 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} type="button" onClick={() => onChange(t.id)} className={`relative h-9 shrink-0 flex-1 whitespace-nowrap rounded-xl px-3.5 text-sm font-medium transition-colors ${value === t.id ? "text-fg" : "text-muted hover:text-fg"}`}>
          {value === t.id && <motion.span layoutId={id} transition={{ type: "spring", stiffness: 520, damping: 38 }} className="absolute inset-0 rounded-xl border border-line bg-bg shadow-sm" />}
          <span className="relative">{t.label}</span>
        </button>
      ))}
    </div>
  );
}
