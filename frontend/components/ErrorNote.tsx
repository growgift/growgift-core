/** How GrowGift says something went wrong: a note carrying the logo mark, in red so it isn't missed. */
export function ErrorNote({
  children,
  small = false,
  className = "",
}: {
  children: React.ReactNode;
  /** A one-line note under a form field. */
  small?: boolean;
  className?: string;
}) {
  if (small) {
    return (
      <span role="alert" className={`error-in mt-1 flex items-center gap-1.5 text-xs font-bold text-red-700 ${className}`}>
        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rotate-45 bg-red-700" />
        <span>{children}</span>
      </span>
    );
  }
  return (
    <div role="alert" className={`error-in flex items-center gap-3 rounded-2xl border-[1.5px] border-red-700/60 border-l-[6px] border-l-red-700 bg-red-50 px-4 py-3 text-left text-sm font-bold text-red-800 ${className}`}>
      <span aria-hidden="true" className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white border-[1.5px] border-red-700">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mark-espresso.png" alt="" className="w-6" />
        <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-700 text-[11px] font-black leading-none text-white">!</span>
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
