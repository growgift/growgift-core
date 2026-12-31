// The children's money lessons. Each unlocks after the one before; passing its short quiz completes it.

export type Lesson = {
  id: string;
  title: string;
  minutes: number;
  summary: string;
  story: string[];
  quiz: { question: string; options: string[]; answer: number }[];
};

export const LESSONS: Lesson[] = [
  {
    id: "what-is-money",
    title: "What is money?",
    minutes: 3,
    summary: "Why we use it, and how you earn it.",
    story: [
      "Money is something everyone agrees to swap for things. Without it you might have to trade your bike for a lot of sandwiches.",
      "People earn money by doing something useful. When you finish a chore and a grown-up approves it, you have earned yours.",
    ],
    quiz: [{ question: "How do you earn money in your family?", options: ["By waiting", "By doing something useful", "By asking twice"], answer: 1 }],
  },
  {
    id: "three-jars",
    title: "Your three jars",
    minutes: 4,
    summary: "Shares, indices and ETFs.",
    story: [
      "Each reward is split into three jars: Shares, Indices and ETFs.",
      "Splitting it means all your money isn't riding on one thing. If one has a bad week, the others may not.",
    ],
    quiz: [{ question: "Why use three jars?", options: ["So it looks bigger", "So everything isn't riding on one thing", "So it can't be counted"], answer: 1 }],
  },
  {
    id: "what-is-a-share",
    title: "What is a share?",
    minutes: 3,
    summary: "Owning a tiny piece of a company.",
    story: [
      "A company can be cut into millions of tiny pieces called shares. If you own one, you own a tiny piece of that company.",
      "If people think the company is doing well, your piece can be worth more. If they don't, it can be worth less.",
    ],
    quiz: [
      { question: "What is a share?", options: ["A tiny piece of a company", "A coupon", "A type of coin"], answer: 0 },
      { question: "Can a share be worth less than you paid?", options: ["No, never", "Yes"], answer: 1 },
    ],
  },
  {
    id: "saving-and-investing",
    title: "Saving and investing",
    minutes: 5,
    summary: "Two ways to look after money.",
    story: [
      "Saving keeps your money safe for later. It doesn't change much.",
      "Investing uses your money to own things that may grow. It can also shrink, so it suits money you won't need soon.",
    ],
    quiz: [{ question: "Which money suits investing?", options: ["Lunch money for today", "Money you won't need for a long time"], answer: 1 }],
  },
  {
    id: "indices-and-etfs",
    title: "Indices and ETFs",
    minutes: 5,
    summary: "Owning lots of companies at once.",
    story: [
      "An index is a list of companies, like the 500 biggest in America. It is used to see how they are doing together.",
      "An ETF is a basket you can buy a slice of. One slice can hold pieces of hundreds of companies.",
    ],
    quiz: [{ question: "What can one slice of an ETF hold?", options: ["Only one company", "Pieces of many companies", "Only cash"], answer: 1 }],
  },
  {
    id: "time",
    title: "Why time helps",
    minutes: 4,
    summary: "Growth on top of growth.",
    story: [
      "If your money grows, next year's growth can happen on the bigger amount. That is called compounding.",
      "It is slow at first. Over many years it can add up, although nothing is promised.",
    ],
    quiz: [{ question: "What is compounding?", options: ["Growth on top of earlier growth", "Spending it all", "Hiding money"], answer: 0 }],
  },
];

/** The first lesson not yet done is open; finished ones can be read again; the rest wait their turn. */
export function lessonState(index: number, done: readonly string[]): "done" | "open" | "locked" {
  if (done.includes(LESSONS[index].id)) return "done";
  return LESSONS.slice(0, index).every((l) => done.includes(l.id)) ? "open" : "locked";
}
