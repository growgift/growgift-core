import type { Config } from "tailwindcss";

// Palette taken from the GrowGift logo: deep navy and warm sand, on white.
//   ink / brand  navy        text, primary buttons
//   brand-deep   lighter navy (hover)
//   sand         logo beige   fills, highlights, dark-section accents
//   sand-soft    pale sand    selected cards, hover fills, soft sections
//   bronze       dark sand    accent TEXT on white (meets WCAG AA)
// One accent everywhere: no separate orange or green.
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0F1C2E",
        canvas: "#FFFFFF",
        brand: { DEFAULT: "#0F1C2E", deep: "#243B5C" },
        sand: { DEFAULT: "#DCC9B8", soft: "#F6F1EC", deep: "#C4A98F" },
        bronze: "#8F6540",
        // Child area only: bright, friendly accents
        kid: {
          sky: "#DCEEFF",
          sun: "#FFE9A8",
          mint: "#D5F5E3",
          coral: "#FFD9D2",
          grape: "#E8DEFF",
          blue: "#2E6BE6",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        body: ["var(--font-nunito)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        lift: "0 2px 0 0 #0F1C2E",
        card: "0 12px 32px -16px rgba(15, 28, 46, 0.30)",
      },
    },
  },
  plugins: [],
} satisfies Config;
