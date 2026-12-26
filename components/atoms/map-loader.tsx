const CORNERS = [[14, 20], [52, 10], [66, 40], [44, 62], [10, 48]];

/** Waiting for a page or a list: a plot outline drawing itself, corner by corner. */
export function MapLoader({ label = "Loading…", className = "" }: { label?: string; className?: string }) {
  return (
    <div role="status" className={`flex flex-col items-center gap-3 py-8 text-xs text-ink-48 ${className}`}>
      <svg aria-hidden viewBox="0 0 76 72" className="h-18 w-19" fill="none">
        <path d={`M${CORNERS.join(" L")} Z`} className="stroke-hairline-strong" strokeWidth="2" strokeLinejoin="round" strokeDasharray="3 5" />
        <path d={`M${CORNERS.join(" L")} Z`} pathLength={1} className="map-loop stroke-action" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {CORNERS.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="4" className="map-corner fill-surface stroke-action" strokeWidth="2" style={{ animationDelay: `${i * 0.32}s` }} />
        ))}
      </svg>
      <span>{label}</span>
    </div>
  );
}
