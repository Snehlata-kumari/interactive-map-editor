/**
 * The background of the account and project pages: a drawn masterplan (our own
 * artwork), in the theme's colours. Decoration only.
 */

/** A block of plots: `cols` × `rows`, from its top-left corner. */
const BLOCKS = [
  { x: 40, y: 60, cols: 5, rows: 2 },
  { x: 40, y: 330, cols: 4, rows: 3 },
  { x: 1060, y: 70, cols: 5, rows: 3 },
  { x: 1110, y: 560, cols: 4, rows: 2 },
  { x: 420, y: 690, cols: 6, rows: 2 },
];
const W = 62;
const H = 78;
const TREES = [[430, 130], [462, 152], [498, 122], [452, 190], [520, 168], [1180, 420], [1215, 448], [1250, 415], [150, 720], [185, 748], [128, 768], [215, 708]];

export function MapBackdrop({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden className={`pointer-events-none size-full ${className}`} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none">
      <path d="M-20 610 C 220 560 260 700 520 640 S 900 520 1080 500 S 1340 330 1460 340 V 410 C 1340 400 1260 560 1090 570 S 800 640 540 710 S 220 640 -20 690 Z" className="fill-action/10" />
      <path d="M390 90 L 640 70 L 660 220 L 400 250 Z" className="fill-success/10" />
      <ellipse cx="1210" cy="440" rx="130" ry="70" className="fill-success/10" />
      <path d="M90 690 L 270 670 L 290 800 L 110 820 Z" className="fill-success/10" />

      <g className="stroke-surface" strokeWidth="26" strokeLinecap="round">
        <path d="M-20 270 C 260 250 420 300 700 270 S 1200 250 1460 280" />
        <path d="M370 -20 C 380 220 330 420 390 920" />
        <path d="M1020 -20 C 990 250 1070 500 1030 920" />
      </g>
      <path d="M-20 270 C 260 250 420 300 700 270 S 1200 250 1460 280" className="stroke-hairline-strong" strokeDasharray="10 12" />

      <g className="fill-surface/60 stroke-hairline-strong">
        {BLOCKS.flatMap((b) =>
          Array.from({ length: b.cols * b.rows }, (_, i) => (
            <rect key={`${b.x}-${b.y}-${i}`} x={b.x + (i % b.cols) * W} y={b.y + Math.floor(i / b.cols) * H} width={W - 6} height={H - 8} rx="3" />
          )),
        )}
      </g>
      <g className="fill-success/25">
        {TREES.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="13" />
        ))}
      </g>

      {/* One plot being outlined, with its pin: what the editor does. */}
      <path d="M1120 632 L 1224 622 L 1240 712 L 1176 738 L 1126 704 Z" pathLength={1} className="map-draw fill-action/10 stroke-action" strokeWidth="2.5" strokeLinejoin="round" />
      <g className="map-pin">
        <path d="M1178 672 c -14 -18 -20 -26 -20 -36 a 20 20 0 0 1 40 0 c 0 10 -6 18 -20 36 Z" className="fill-action" />
        <circle cx="1178" cy="636" r="7" className="fill-surface" />
      </g>
    </svg>
  );
}
