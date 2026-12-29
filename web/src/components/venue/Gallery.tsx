import { useRef, useState } from "react";

export function Scene({ n }: { n: number }) {
  // Placeholder artwork used until the owner uploads photos.
  const v = n % 3;
  return (
    <svg viewBox="0 0 400 300" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="400" height="300" fill="var(--hero1)" />
      <rect y="190" width="400" height="110" fill="var(--hero2)" />
      {v === 0 && <><rect x="165" y="70" width="70" height="230" fill="var(--hero3)" /><rect x="185" y="92" width="30" height="3" fill="#F4EFE4" /><rect x="185" y="262" width="30" height="3" fill="#F4EFE4" /></>}
      {v === 1 && <><path d="M0 190 L200 120 L400 190Z" fill="var(--hero4)" /><rect x="120" y="190" width="160" height="110" fill="var(--hero3)" /></>}
      {v === 2 && <><circle cx="200" cy="170" r="90" fill="none" stroke="#F4EFE4" strokeOpacity=".4" strokeWidth="3" /><rect x="188" y="110" width="24" height="120" fill="var(--hero3)" /></>}
      <rect width="400" height="40" fill="var(--hero4)" />
      {[70, 150, 250, 330].map((x) => <circle key={x} cx={x} cy="20" r="7" fill="#F0D9A0" />)}
    </svg>
  );
}

function Tile({ id, name, n, className = "" }: { id?: string; name: string; n: number; className?: string }) {
  return (
    <div className={`overflow-hidden bg-card ${className}`}>
      {id ? <img src={`/photos/${id}`} alt={name} className="h-full w-full object-cover" loading={n === 0 ? "eager" : "lazy"} /> : <Scene n={n} />}
    </div>
  );
}

export function Gallery({ photos, name, compact }: { photos: string[]; name: string; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const count = Math.max(photos.length, 1);
  if (compact) return (
    <div className="relative h-full">
      <div onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {photos.map((id) => <Tile key={id} id={id} name={name} n={0} className="h-full w-full shrink-0 snap-center" />)}
      </div>
      {count > 1 && <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-xs font-medium text-white">{i + 1} / {count}</span>}
    </div>
  );
  return (
    <>
      {/* Mobile and tablet: swipe carousel */}
      <div className="relative lg:hidden">
        <div
          ref={ref}
          onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="flex h-[220px] snap-x snap-mandatory overflow-x-auto sm:h-[320px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {(photos.length ? photos : [undefined]).map((id, n) => (
            <Tile key={id ?? n} id={id} name={name} n={n} className="h-full w-full shrink-0 snap-center" />
          ))}
        </div>
        {count > 1 && (
          <span className="absolute bottom-11 right-4 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white">{i + 1} / {count}</span>
        )}
      </div>

      {/* Desktop: photo grid */}
      <div className="hidden h-[420px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-3xl lg:grid">
        <Tile id={photos[0]} name={name} n={0} className="col-span-2 row-span-2" />
        {[1, 2, 3, 4].map((n) => <Tile key={n} id={photos[n]} name={name} n={n} />)}
      </div>
    </>
  );
}
