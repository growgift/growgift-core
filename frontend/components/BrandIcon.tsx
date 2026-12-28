// GrowGift's own status icon: the logo mark on a sand disc, with a badge saying how things went.
export type BrandIconKind = "celebrate" | "gift" | "waiting" | "problem";

const BADGE: Record<BrandIconKind, string> = {
  celebrate: "M71 79l6 6 12-13",
  gift: "M70 76h20v6H70zM73 82v9h14v-9M80 76v15M80 76c-9 0-9-9 0 0c9-9 9 0 0 0",
  waiting: "M80 70v10l7 5",
  problem: "M80 70v12M80 89v.5",
};

export function BrandIcon({ kind = "celebrate", className = "" }: { kind?: BrandIconKind; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`mx-auto h-24 w-24 ${className}`}>
      <circle cx="48" cy="50" r="40" fill="#E8E1D5" />
      <image href="/brand/logo-mark-espresso.png" x="22" y="28" width="52" height="42" />
      {(kind === "celebrate" || kind === "gift") && (
        <path d="M13 14v10M8 19h10M87 30v8M83 34h8M10 80v6M7 83h6" stroke="#6B5D50" strokeWidth="2.5" strokeLinecap="round" />
      )}
      <circle cx="80" cy="80" r="17" fill="#2C221E" stroke="#FAF8F5" strokeWidth="3" />
      <path d={BADGE[kind]} fill="none" stroke="#FAF8F5" strokeWidth={kind === "gift" ? 2.5 : 4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
