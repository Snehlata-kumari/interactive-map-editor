/**
 * The product's mark (our own drawing): a plot being edited, its four corner
 * handles and a pin in the middle. app/icon.svg is the same drawing.
 */
export function Logo({ className = "size-7" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={`shrink-0 ${className}`}>
      <rect width="32" height="32" rx="7" className="fill-action" />
      <path d="M7 7h18v18H7Z" fill="none" stroke="white" strokeWidth="1.5" />
      {[[5, 5], [23, 5], [23, 23], [5, 23]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="4" height="4" rx="1" fill="white" />
      ))}
      <path d="M16 22.25c-3-3.1-4.5-5.4-4.5-7.75a4.5 4.5 0 0 1 9 0c0 2.35-1.5 4.65-4.5 7.75Z" fill="white" />
      <circle cx="16" cy="14.5" r="1.75" className="fill-action" />
    </svg>
  );
}
