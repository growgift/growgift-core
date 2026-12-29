/** A live preview of the gold certificate card, filled in as the buyer types. */
export function CertificatePreview({
  giver,
  receiver,
  amount,
  company,
  symbol,
}: {
  giver: string;
  receiver: string;
  amount: number;
  company: string;
  symbol: string;
}) {
  const row = (label: string, value: string) => (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6B4E12]">{label}</p>
      <p className="font-display text-xl font-semibold leading-tight break-words">{value}</p>
    </div>
  );
  return (
    <figure className="space-y-2">
      <div className="rounded-2xl border border-[#9C7A2F] bg-gradient-to-br from-[#F6E3A6] via-[#E5C366] to-[#C9A24A] p-5 space-y-3 text-[#2C221E] shadow-card">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em]">GrowGift · Premium share certificate</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-mark-espresso.png" alt="" className="w-10 shrink-0" />
        </div>
        {row("Giver", giver.trim() || "Your name")}
        {row("Receiver", receiver.trim() || "Their name")}
        <p className="border-t border-[#2C221E]/25 pt-3 font-semibold">
          A${amount.toFixed(2)} of {company} ({symbol})
        </p>
        <p className="text-[11px] text-[#6B4E12]">Certificate number is issued with your gift</p>
      </div>
      <figcaption className="text-center text-xs text-ink/55">Preview</figcaption>
    </figure>
  );
}
