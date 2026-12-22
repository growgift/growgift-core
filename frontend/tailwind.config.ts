import type { Config } from "tailwindcss";

// "Alabaster Ivory & Deep Espresso" (design review V3): quiet luxury, warm neutrals instead of pure white and black.
//   ink / brand  Deep Espresso  #2C221E  text, primary buttons
//   canvas       Alabaster Ivory #FAF8F5  page background
//   sand         Warm Sand    #E8E1D5  fills, borders, highlights
//   taupe        Muted Taupe  #8C7D70  secondary text and icons (large text only on ivory)
//   bronze       darker taupe #6B5D50  accent TEXT (meets WCAG AA on ivory)
// One accent everywhere: no separate orange or green.
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#2C221E",
        canvas: "#FAF8F5",
        brand: { DEFAULT: "#2C221E", deep: "#4A3B33" },
        sand: { DEFAULT: "#E8E1D5", soft: "#F2EDE4", deep: "#D3C7B4" },
        taupe: "#8C7D70",
        bronze: "#6B5D50",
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
        lift: "0 2px 0 0 #2C221E",
        card: "0 12px 32px -16px rgba(44, 34, 30, 0.22)",
      },
    },
  },
  plugins: [],
} satisfies Config;
