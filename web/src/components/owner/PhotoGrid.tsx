import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import { resize } from "@/lib/image";

// Existing photos (by id) plus newly chosen ones (data URLs). The first photo is the cover.
export function PhotoGrid({ keep, add, max, onChange, small }: { keep: string[]; add: string[]; max: number; onChange: (keep: string[], add: string[]) => void; small?: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const total = keep.length + add.length;
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const out: string[] = [];
    for (const f of [...(e.target.files ?? [])]) { if (total + out.length >= max) break; try { out.push(await resize(f)); } catch { /* skip */ } }
    onChange(keep, [...add, ...out]); e.target.value = "";
  }
  const tile = "relative aspect-square overflow-hidden rounded-xl border border-line";
  const x = "absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white";
  return (
    <div className={`grid gap-2.5 ${small ? "grid-cols-4" : "grid-cols-4 sm:grid-cols-5"}`}>
      {keep.map((id) => <div key={id} className={tile}><img src={`/photos/${id}`} alt="" className="h-full w-full object-cover" /><button type="button" aria-label="Remove photo" className={x} onClick={() => onChange(keep.filter((k) => k !== id), add)}><X size={13} /></button></div>)}
      {add.map((p, i) => <div key={i} className={tile}><img src={p} alt="" className="h-full w-full object-cover" /><button type="button" aria-label="Remove photo" className={x} onClick={() => onChange(keep, add.filter((_, j) => j !== i))}><X size={13} /></button></div>)}
      {total < max && <button type="button" onClick={() => file.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-dashed border-line text-xs text-muted hover:border-muted"><ImagePlus size={20} />Add</button>}
      <input ref={file} type="file" accept="image/*" multiple className="hidden" onChange={pick} />
    </div>
  );
}
