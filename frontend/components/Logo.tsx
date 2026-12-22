// The GrowGift logo: mark + wordmark + tagline, in Deep Espresso (design review V3).
// Built from the logo artwork plus live text for the tagline, so it stays sharp at any size.
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`} role="img" aria-label="GrowGift, the gift of ownership">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-mark-espresso.png" alt="" aria-hidden="true" width={44} height={36} className="h-8 w-auto" />
      <span className="flex flex-col leading-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-wordmark-espresso.png" alt="" aria-hidden="true" width={130} height={25} className="h-[22px] w-auto" />
        <span className="mt-1 text-[7.5px] font-semibold uppercase tracking-[0.14em] text-ink/70">The gift of ownership</span>
      </span>
    </span>
  );
}
