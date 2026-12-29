import type { GGIconName } from "@/components/GGIcon";

const ICONS: Record<string, GGIconName> = {
  "gaming": "game",
  "space": "rocket",
  "ai-robotics": "robot",
  "everyday": "cart",
  "planet": "globe",
  "automobiles": "car",
  "sports": "ball",
  "food": "chocolate",
  "etfs": "chart",
};

export const collectionIcon = (slug: string): GGIconName => ICONS[slug] ?? "chart";
