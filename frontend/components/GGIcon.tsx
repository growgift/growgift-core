// GrowGift's own icons, used instead of emoji so they look the same everywhere and match the brand.
// Line drawings on a 24×24 grid in the current text colour. `badge` sets one on the sand disc, with the
// rising arrow from the logo beside it, for the large illustrations.

const PATHS = {
  gift: "M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 5.5 8 4s4 0 4 3c0-3 3-4.5 4-3s-1 3-4 3",
  jar: "M7 3h10M8 3v3c-2 1-3 2.500-3 5v8a2 2 0 002 2h10a2 2 0 002-2v-8c0-2.500-1-4-3-5V3M8 16h8M12 12v8",
  sprout: "M12 21v-9M12 12C12 8 9 6 4 6c0 4 3 6 8 6M12 14c0-4 3-7 8-7 0 4-3 7-8 7M7 21h10",
  tree: "M12 21v-6M12 15c-5 0-8-2.500-6-6-1-4 3-6 6-5 3-1 7 1 6 5 2 3.500-1 6-6 6M9 21h6M12 15l3-3M12 13L9.500 10.500",
  piggy: "M5 12a7 6 0 0113-2l2 .500v4l-2 .500a7 6 0 01-2 2.500V20h-3v-2h-3v2H7v-3a6 6 0 01-2-5zM10 6h4M16 11v.100M5 12l-2-1",
  lock: "M6 11h12v10H6zM9 11V8a3 3 0 016 0v3M12 15v2",
  key: "M8 15a4.500 4.500 0 110-9 4.500 4.500 0 010 9zM11.500 12.500L20 21M17 18l2-2M14.500 15.500l2-2",
  eye: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6",
  eyeOff: "M4 4l16 16M9.500 6.300A10 10 0 0112 6c6 0 10 6 10 6a18 18 0 01-3 3.500M6 7.800C3.500 9.500 2 12 2 12s4 6 10 6c1.500 0 2.800-.300 4-.900",
  rocket: "M14 4c3-1 5-1 6-1 0 1 0 3-1 6l-6 7-5-5zM8 11l-4 1-1 3 4 0M13 16l-1 4-3 1 0-4M15 8.500v.100",
  chores: "M6 5h12v16H6zM9 5V3h6v2M9 11l1.500 1.500L13 10M9 17l1.500 1.500L13 16M15 11.500h1M15 17.500h1",
  building: "M5 21V4h10v17M15 9h4v12M3 21h18M8 8h1M11 8h1M8 12h1M11 12h1M8 16h1M11 16h1",
  cap: "M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6",
  moon: "M20 14A8.500 8.500 0 0110 4a8.500 8.500 0 1010 10M16 4h4l-4 4h4",
  document: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  tools: "M14 7a4 4 0 015-4l-3 3 2 2 3-3a4 4 0 01-5 5l-8 9-3-3 9-8z",
  search: "M10.500 4a6.500 6.500 0 110 13 6.500 6.500 0 010-13zM15.500 15.500L21 21M8 12l2-2 1.500 1.500L14 9",
  box: "M3 8l9-4 9 4v9l-9 4-9-4zM3 8l9 4 9-4M12 12v9M7.500 6l9 4",
  mail: "M3 6h18v12H3zM3 7l9 7 9-7",
  person: "M12 4a4 4 0 110 8 4 4 0 010-8zM4 21c0-4.500 3.500-7 8-7s8 2.500 8 7",
  child: "M12 6a3.500 3.500 0 110 7 3.500 3.500 0 010-7zM6 21c0-3.500 2.500-5.500 6-5.500s6 2 6 5.500M12 6c0-2 1-3 3-3",
  family: "M8 4a3 3 0 110 6 3 3 0 010-6zM17 7a2.500 2.500 0 110 5 2.500 2.500 0 010-5zM2 20c0-4 2.500-6.500 6-6.500s6 2.500 6 6.500M14.500 15.500c3.500-1.500 7.500.500 7.500 4.500",
  sparkle: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM19 3v4M17 5h4",
  game: "M7 8h10a5 5 0 015 5c0 6-4 5-6 2H8c-2 3-6 4-6-2a5 5 0 015-5zM7 11v3M5.500 12.500h3M16 11.500v.100M18.500 13v.100",
  robot: "M6 9h12v10H6zM12 9V5M12 4v.100M9 13v.100M15 13v.100M9 16h6M3 12v4M21 12v4",
  cart: "M3 4h3l2 11h10l3-8H7M9 20v.100M17 20v.100",
  globe: "M12 3a9 9 0 110 18 9 9 0 010-18zM3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18",
  car: "M4 17v-5l2-5h12l2 5v5zM4 12h16M7 17v2M17 17v2M7.500 14.500v.100M16.500 14.500v.100",
  ball: "M12 3a9 9 0 110 18 9 9 0 010-18zM12 8l4 3-1.500 4.500h-5L8 11zM12 8V3M16 11l4.500-1.500M14.500 15.500L17 20M9.500 15.500L7 20M8 11L3.500 9.500",
  chocolate: "M6 3h12v18H6zM12 3v18M6 9h12M6 15h12",
  chart: "M3 20h18M6 20v-5M10 20v-8M14 20v-6M18 20V9M4 11l5-5 4 3 7-6M16 3h4v4",
  check: "M5 12.500l4.500 4.500L19 7",
  clock: "M12 3a9 9 0 110 18 9 9 0 010-18zM12 7v5l3.500 2.500",
  camera: "M3 8h4l2-3h6l2 3h4v12H3zM12 10a3.500 3.500 0 110 7 3.500 3.500 0 010-7z",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
} as const;

export type GGIconName = keyof typeof PATHS;

export function GGIcon({ name, className = "", badge = false }: { name: GGIconName; className?: string; badge?: boolean }) {
  const line = <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />;
  if (!badge) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={`inline-block shrink-0 align-[-0.2em] ${className || "h-[1.2em] w-[1.2em]"}`}>
        {line}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={`inline-block shrink-0 ${className || "h-16 w-16"}`}>
      <circle cx="23" cy="25" r="21" fill="#E8E1D5" />
      <g transform="translate(9.8 11.8) scale(1.1)" className="text-ink">{line}</g>
      <path d="M33 11l5-4 3 2 5-5M41 4h5v5" fill="none" stroke="#6B5D50" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
