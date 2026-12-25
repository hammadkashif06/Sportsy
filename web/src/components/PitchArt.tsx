// Decorative top-down cricket ground (line art). Used on the sign-in page.
export function PitchArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={className} fill="none" aria-hidden="true">
      <circle cx="200" cy="200" r="190" stroke="#fff" strokeOpacity=".16" strokeWidth="2" />
      <circle cx="200" cy="200" r="118" stroke="#fff" strokeOpacity=".16" strokeWidth="2" strokeDasharray="3 9" strokeLinecap="round" />
      <rect x="178" y="104" width="44" height="192" rx="3" fill="#fff" fillOpacity=".06" stroke="#fff" strokeOpacity=".28" strokeWidth="2" />
      <path d="M168 134h64M168 266h64M178 118h44M178 282h44" stroke="#fff" strokeOpacity=".32" strokeWidth="2" strokeLinecap="round" />
      <path d="M192 108v-8M200 108v-8M208 108v-8M192 292v8M200 292v8M208 292v8" stroke="#fff" strokeOpacity=".5" strokeWidth="2.5" strokeLinecap="round" />
      <g transform="translate(92 292)">
        <circle r="18" fill="#fff" fillOpacity=".08" stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
        <path d="M-7-13c7 8 7 18 0 26M7-13c-7 8-7 18 0 26" stroke="#fff" strokeOpacity=".5" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    </svg>
  );
}
