import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { Scene } from "@/components/venue/Gallery";
import { pkr, type VenueHit } from "@/lib/api";

// Phone: compact row (photo left). Tablet and desktop: photo on top.
export function VenueCard({ v, n = 0 }: { v: VenueHit; n?: number }) {
  return (
    <Link to={`/v/${v.slug}`} className="group flex overflow-hidden rounded-2xl border border-line bg-card transition-colors hover:border-muted/50 sm:block">
      <div className="h-[104px] w-[116px] shrink-0 overflow-hidden bg-line sm:aspect-[16/9] sm:h-auto sm:w-full">
        {v.cover ? <img src={`/photos/${v.cover}`} alt={v.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" /> : <Scene n={n} />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center p-3 sm:block sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 truncate text-[15px] font-semibold">{v.name}</h3>
          <span className="hidden shrink-0 rounded-full bg-tag px-2.5 py-0.5 text-xs font-medium text-tag-fg sm:inline">{v.type === "indoor" ? "Indoor" : "Ground"}</span>
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><MapPin size={14} className="shrink-0" /><span className="truncate">{v.area}</span></p>
        <div className="mt-1.5 flex items-center justify-between sm:mt-3">
          <p className="text-sm"><span className="text-[15px] font-semibold sm:text-base">{pkr(v.price)}</span><span className="text-muted"> / {v.slotMinutes === 60 ? "hour" : `${v.slotMinutes} min`}</span></p>
          <span className="rounded-full bg-tag px-2 py-0.5 text-[11px] font-medium text-tag-fg sm:hidden">{v.type === "indoor" ? "Indoor" : "Ground"}</span>
        </div>
      </div>
    </Link>
  );
}
