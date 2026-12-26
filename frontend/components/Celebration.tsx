"use client";

// The unwrapping moment: confetti, and a ticker that spins like a slot machine before it settles.
// Both stand still for people who ask their device for reduced motion.

import { useEffect, useState } from "react";

const COLOURS = ["#E4785A", "#6FA58C", "#D9A441", "#8E7CC3", "#2E6BE6", "#E0607E"];
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-72 overflow-hidden">
      {Array.from({ length: 36 }, (_, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            // Fixed pattern rather than random, so server and browser draw the same thing.
            left: `${(i * 37) % 100}%`,
            top: `${(i * 53) % 85}%`,
            background: COLOURS[i % COLOURS.length],
            animationDelay: `${(i % 9) * 90}ms`,
            rotate: `${(i * 47) % 360}deg`,
          }}
        />
      ))}
    </div>
  );
}

export function SpinningText({ text, duration = 1400 }: { text: string; duration?: number }) {
  const [shown, setShown] = useState(text);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(text);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      // Letters settle one by one from the left, like slot-machine reels.
      const settled = Math.floor(((Date.now() - started) / duration) * (text.length + 1));
      if (settled >= text.length) {
        setShown(text);
        window.clearInterval(timer);
        return;
      }
      setShown(
        [...text].map((ch, i) => (i < settled || !/[A-Z]/.test(ch) ? ch : LETTERS[Math.floor(Math.random() * 26)])).join(""),
      );
    }, 70);
    return () => window.clearInterval(timer);
  }, [text, duration]);

  return (
    <span aria-label={text}>
      <span aria-hidden="true">{shown}</span>
    </span>
  );
}
