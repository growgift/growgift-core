"use client";

import { useEffect, useState } from "react";

/** GrowGift's rising bars, animated, with a friendly line that changes while a slow request is on its way. */
export function LoadingMark({ messages }: { messages: string[] }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    // Moves on and stays on the last message, so a long wait doesn't look like it is starting over.
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, messages.length - 1)), 2000);
    return () => clearInterval(timer);
  }, [messages.length]);

  return (
    <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
      <svg viewBox="0 0 64 56" aria-hidden="true" className="h-16 w-20 text-ink">
        {[
          [6, 18],
          [22, 28],
          [38, 38],
        ].map(([x, height], i) => (
          <rect key={x} x={x} y={52 - height} width="10" height={height} rx="2" fill="currentColor" className="grow-bar" style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
        <path d="M6 24L24 14l10 6L56 4M45 4h11v11" fill="none" stroke="#c9a86a" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="grow-arrow" />
      </svg>
      <p className="font-semibold">{messages[step]}</p>
    </div>
  );
}
