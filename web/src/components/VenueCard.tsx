import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { Scene } from "@/components/venue/Gallery";
import { pkr, type VenueHit } from "@/lib/api";

export function VenueCard({ v, n = 0 }: { v: VenueHit; n?: number }) {
  return (
    <Link to={`/v/${v.slug}`} className="group block overflow-hidden rounded-2xl border border-line bg-card transition-colors hover:border-muted/50">
      <div className="aspect-[4/3] overflow-hidden bg-line">
        {v.cover ? <img src={`/photos/${v.cover}`} alt={v.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" /> : <Scene n={n} />}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 truncate text-[15px] font-semibold">{v.name}</h3>
          <span className="shrink-0 rounded-full bg-tag px-2.5 py-0.5 text-xs font-medium text-tag-fg">{v.type === "indoor" ? "Indoor" : "Ground"}</span>
        </div>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted"><MapPin size={14} className="shrink-0" /><span className="truncate">{v.area}</span></p>
        <p className="mt-3 text-sm"><span className="text-base font-semibold">{pkr(v.price)}</span><span className="text-muted"> / {v.slotMinutes === 60 ? "hour" : `${v.slotMinutes} min`}</span></p>
      </div>
    </Link>
  );
}
