// Marketing copy that is shown in more than one place (home, How it works, FAQ).
// Kept in one file so wording changes are made once. Plain data, no React.

export type Step = { n: string; title: string; bullets: string[] };

export const GIFTING_STEPS: Step[] = [
  {
    n: "01",
    title: "Pick a company they love",
    bullets: [
      "Choose from curated collections: gaming, space, the brands on their lunchbox.",
      "Add a personal message to make it theirs.",
    ],
  },
  {
    n: "02",
    title: "We ship your gift",
    bullets: [
      "Option 1, with a real gift box: a beautiful box arrives with a share certificate-style ticket, goodies and a one-time redemption code.",
      "Option 2, shares only: the one-time redemption code goes straight to their inbox by email.",
    ],
  },
  {
    n: "03",
    title: "They scan, redeem, own",
    bullets: [
      "The recipient scans the QR code and verifies their identity once.",
      "The shares are bought and redeemed into their own account.",
      "A parent or guardian looks after the account, while kids get their own safe, view-only space to follow their shares.",
    ],
  },
];

export const FAMILY = {
  heading: "The family investing platform kids actually learn from",
  description:
    "Give your kids tasks around the house and reward them when they're done. Every reward is split equally into three jars: one for shares, one for market indices and one for ETFs. Once the jars hold A$50, you can turn the money into real investments. Along the way, simple money lessons and activities help them understand what their money can do.",
  features: [
    { bold: "You set the tasks.", rest: "Kids earn when they finish them." },
    { bold: "Rewards split automatically", rest: "into Shares, Indices and ETFs jars." },
    { bold: "Money lessons and activities", rest: "that build good habits early." },
  ],
  jars: [
    { name: "Shares", pct: "⅓", note: "in a company you choose" },
    { name: "Indices", pct: "⅓", note: "following a market index" },
    { name: "ETFs", pct: "⅓", note: "in a fund you choose" },
  ],
  cta: "Explore family investment",
};

export type Faq = { q: string; a: string };

// Plain-language answers, written from how the product behaves today.
// Fees and limits are described, not quoted, except the gift limits that the
// gift builder itself enforces.
export const FAQS: Faq[] = [
  {
    q: "Which shares can I gift?",
    a: "US-listed shares and ETFs only. Shares are bought in US dollars and valued in Australian dollars at the day's rate.",
  },
  {
    q: "What is GrowGift?",
    a: "GrowGift lets you give a piece of a real share, on its own or in a gift box. The recipient redeems a one-time code and the shares are bought into an account in their own name.",
  },
  {
    q: "Do I need an investment account to give a gift?",
    a: "No. You pay for the gift on a secure payment page. Only the person who receives the gift needs an account, and they set it up when they redeem.",
  },
  {
    q: "How do I send a gift?",
    a: "Choose a physical gift box or a digital gift by email, pick a company, choose an amount, add a message and pay. A gift box is posted to your recipient; a digital gift sends the redemption code to their inbox.",
  },
  {
    q: "What does the person receiving the gift need to do?",
    a: "They scan the QR code or type the one-time code on the Redeem a gift page, verify their identity once, and the shares are bought into their own account.",
  },
  {
    q: "When are the shares bought?",
    a: "When your recipient redeems, not when you pay. Your gift is a fixed dollar amount, so the number of shares depends on the share price on the day they redeem.",
  },
  {
    q: "How much can I gift?",
    a: "Between $20 and $4,500 per gift. A postage fee applies to gift boxes and a small service fee applies to digital gifts. The total is shown before you pay.",
  },
  {
    q: "How long does a redemption code last?",
    a: "Each code can be used once and expires 36 months after it is issued.",
  },
  {
    q: "How do children's accounts work?",
    a: "A parent or guardian looks after the account. Children sign in with their own login code and PIN to a safe, view-only space where they can follow their jars and shares. They cannot buy, sell or change anything.",
  },
  {
    q: "Is investing risky?",
    a: "Yes. The value of shares can go down as well as up, and you can lose some or all of the money invested. GrowGift does not give financial advice. Think about your own situation, or speak to a licensed adviser, before you decide.",
  },
];

export const TERMS_SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "About these terms",
    body: [
      "These terms apply when you buy, send, receive or redeem a GrowGift gift, or use a GrowGift account.",
      "This page is a plain-language summary of how GrowGift works today. The full legal terms will replace it.",
    ],
  },
  {
    title: "How a gift works",
    body: [
      "A gift is a fixed dollar amount for a company you choose. The shares are bought when the recipient redeems the gift, at the price available at that time, so the number of shares can differ from what the amount would have bought on the day you paid.",
      "The recipient must complete an identity check and have an account with our brokerage partner before shares can be bought for them.",
    ],
  },
  {
    title: "Fees",
    body: [
      "A postage fee applies to gift boxes and a service fee applies to digital gifts. The gift box price, fees and total are shown before you pay.",
    ],
  },
  {
    title: "Redemption codes",
    body: [
      "Each code can be used once and expires 36 months after it is issued. Keep codes private. Anyone with the code can redeem the gift.",
    ],
  },
  {
    title: "Investment risk",
    body: [
      "The value of shares can fall as well as rise, and you may get back less than was invested. Nothing on this website is financial advice.",
    ],
  },
  {
    title: "Children's accounts",
    body: [
      "A parent or guardian is responsible for a child's account. Children have a view-only space and cannot buy, sell or change anything.",
    ],
  },
  {
    title: "Your information",
    body: [
      "We collect only what we need to run the service and share it with the payment, shipping, email and brokerage providers that make it work.",
    ],
  },
];
