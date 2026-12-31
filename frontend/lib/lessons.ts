// The children's money lessons. Each unlocks after the one before; passing its short quiz completes it.
// New lessons go at the end: progress is saved by id.

import type { GGIconName } from "../components/GGIcon";

export type Question = { question: string; options: string[]; answer: number; why: string };
export type Lesson = {
  id: string;
  icon: GGIconName;
  title: string;
  minutes: number;
  summary: string;
  story: string[];
  fact: string;
  tryThis: string;
  quiz: Question[];
};

export const LESSONS: Lesson[] = [
  {
    id: "what-is-money",
    icon: "piggy",
    title: "What is money?",
    minutes: 4,
    summary: "Why we use it, and how you earn it.",
    story: ["Imagine you want a football, and all you have is a basket of apples. You would need to find someone who has a football AND wants apples. Tricky!", "Money fixes that. It is something everyone agrees to swap for things, so you can trade your work today for something you want later.", "People earn money by doing something useful. When you water the garden or fold the clothes and a grown-up approves it, you have earned yours."],
    fact: "Long ago, people used shells, salt and even giant stones as money.",
    tryThis: "Ask a grown-up what their first job was and what they bought with the money.",
    quiz: [
      { question: "How do you earn money in your family?", options: ["By waiting", "By doing something useful", "By asking twice"], answer: 1, why: "Money is what you get for helping or making something." },
      { question: "Why is money easier than swapping things?", options: ["Everyone agrees to take it", "It tastes better", "It never runs out"], answer: 0, why: "Because everyone accepts it, you don't need a perfect swap." },
      { question: "Can money run out?", options: ["No", "Yes, if you spend it all"], answer: 1, why: "Once it is spent, you have to earn more." },
    ],
  },
  {
    id: "three-jars",
    icon: "jar",
    title: "Your three jars",
    minutes: 4,
    summary: "Shares, indices and ETFs.",
    story: ["Every reward you earn is split into three jars: Shares, Indices and ETFs.", "Think of carrying eggs. If they are all in one basket and you trip, they all break. In three baskets, most are safe.", "Your jars work the same way. If one has a bad week, the others may not."],
    fact: "Grown-ups call this 'diversifying'. You're already doing it!",
    tryThis: "Look at your three jars. What would you like each one to be for?",
    quiz: [
      { question: "Why use three jars?", options: ["So it looks bigger", "So everything isn't riding on one thing", "So it can't be counted"], answer: 1, why: "Spreading money out means one bad week hurts less." },
      { question: "You earn $3. How much goes into each jar?", options: ["$3", "$1", "Nothing"], answer: 1, why: "$3 shared equally between three jars is $1 each." },
      { question: "What is spreading your money out called?", options: ["Diversifying", "Disappearing"], answer: 0, why: "Diversifying means not putting all your eggs in one basket." },
    ],
  },
  {
    id: "what-is-a-share",
    icon: "building",
    title: "What is a share?",
    minutes: 4,
    summary: "Owning a tiny piece of a company.",
    story: ["Picture a giant pizza. Cut it into millions of tiny slices. A company can be cut up like that, and each slice is called a share.", "If you own one, you own a tiny piece of that company: its ideas, its shops and its work.", "If lots of people think the company is doing well, your slice can be worth more. If they don't, it can be worth less."],
    fact: "You don't have to buy a whole share. You can own part of one.",
    tryThis: "Find three things at home and guess which company made each one.",
    quiz: [
      { question: "What is a share?", options: ["A tiny piece of a company", "A coupon", "A type of coin"], answer: 0, why: "Owning a share makes you a part-owner." },
      { question: "Can a share be worth less than you paid?", options: ["No, never", "Yes"], answer: 1, why: "Prices go up and down. That is normal, and it is why we are patient." },
      { question: "If you own a share of a toy company, you are…", options: ["Its boss", "A part-owner", "Its only customer"], answer: 1, why: "A part-owner owns a slice, but doesn't run the company." },
    ],
  },
  {
    id: "saving-and-investing",
    icon: "sprout",
    title: "Saving and investing",
    minutes: 5,
    summary: "Two ways to look after money.",
    story: ["Saving is like putting a seed in a drawer. It stays safe, but it stays a seed.", "Investing is like planting it. It might grow into a big plant. Sometimes bad weather slows it down or damages it.", "So keep money you need soon in savings. Invest money you can leave alone for a long time."],
    fact: "Some trees take 20 years to grow tall. Money can need patience too.",
    tryThis: "Name one thing you want soon and one you want when you are grown up.",
    quiz: [
      { question: "Which money suits investing?", options: ["Lunch money for today", "Money you won't need for a long time"], answer: 1, why: "Time gives your money a chance to recover from bad days." },
      { question: "Which is usually safer for money you need next week?", options: ["Saving", "Investing"], answer: 0, why: "Savings don't jump up and down." },
      { question: "Can investing lose money?", options: ["Yes, it can", "Never"], answer: 0, why: "It can grow or shrink. Nothing is promised." },
    ],
  },
  {
    id: "indices-and-etfs",
    icon: "globe",
    title: "Indices and ETFs",
    minutes: 5,
    summary: "Owning lots of companies at once.",
    story: ["An index is like a class report. It shows how a whole group of companies is doing, such as the 500 biggest in America.", "An ETF is like a fruit salad. One bowl holds lots of different fruit. One ETF holds pieces of lots of different companies.", "If one strawberry is squashy, you still have a tasty bowl."],
    fact: "Some ETFs hold thousands of companies from all around the world.",
    tryThis: "Make your own 'company salad': write down five companies you would put in it.",
    quiz: [
      { question: "What can one slice of an ETF hold?", options: ["Only one company", "Pieces of many companies", "Only cash"], answer: 1, why: "An ETF is a basket of many things." },
      { question: "What does an index show?", options: ["How a group of companies is doing", "What the weather is", "Your pocket money"], answer: 0, why: "It is a scoreboard for a group." },
      { question: "If one company in a big ETF struggles, what happens?", options: ["Everything is lost", "The others help balance it"], answer: 1, why: "That is the power of owning many." },
    ],
  },
  {
    id: "time",
    icon: "clock",
    title: "Why time helps",
    minutes: 4,
    summary: "Growth on top of growth.",
    story: ["Roll a small snowball down a hill. It picks up snow, gets bigger, and then picks up even more.", "Money can do something similar. If it grows, next year's growth can happen on the bigger amount. That is called compounding.", "It is slow at first. Over many years it can add up, although nothing is promised."],
    fact: "Children have something most grown-ups wish they had more of: time.",
    tryThis: "Count how many years until you turn 18. That is your snowball's hill.",
    quiz: [
      { question: "What is compounding?", options: ["Growth on top of earlier growth", "Spending it all", "Hiding money"], answer: 0, why: "Your growth can grow too." },
      { question: "Who has more time for money to grow?", options: ["Someone who starts young", "Someone who starts late"], answer: 0, why: "Starting early gives a longer hill." },
      { question: "Is growth guaranteed?", options: ["Yes, always", "No"], answer: 1, why: "Investments can go down as well as up." },
    ],
  },
  {
    id: "needs-and-wants",
    icon: "cart",
    title: "Needs and wants",
    minutes: 4,
    summary: "Choosing what to spend on.",
    story: ["A need is something you can't do without: food, a home, warm clothes.", "A want is something that is fun to have: a new game, stickers, ice cream.", "Wants are fine! Just check the needs are covered first, and ask: will I still love this next month?"],
    fact: "Waiting one day before buying something helps many people decide if they really want it.",
    tryThis: "Sort five things in your room into needs and wants.",
    quiz: [
      { question: "Which of these is a need?", options: ["A video game", "Dinner", "A fifth teddy"], answer: 1, why: "You need food to live and grow." },
      { question: "Is it bad to want things?", options: ["Yes", "No, just choose wisely"], answer: 1, why: "Wants are part of life. Planning helps you enjoy them." },
      { question: "What can help you decide?", options: ["Waiting a little", "Buying quickly"], answer: 0, why: "Waiting gives you time to think." },
    ],
  },
  {
    id: "goals",
    icon: "sparkle",
    title: "Setting a goal",
    minutes: 4,
    summary: "Turn a wish into a plan.",
    story: ["A wish is 'I would love a bike'. A goal is 'I will save $120 for a bike'.", "Break it into steps. If a chore earns $5, how many chores do you need? Every one moves your bar along.", "Put a picture of your goal where you can see it. It helps you keep going."],
    fact: "Crossing off small steps feels good, and that makes the next step easier.",
    tryThis: "Ask a grown-up to add a goal and a photo to one of your jars.",
    quiz: [
      { question: "Which is a goal?", options: ["I like bikes", "I will save $120 for a bike"], answer: 1, why: "A goal has a clear target." },
      { question: "You need $20 and earn $5 a chore. How many chores?", options: ["2", "4", "20"], answer: 1, why: "Four lots of $5 make $20." },
      { question: "What helps you stick with it?", options: ["Watching your progress", "Forgetting about it"], answer: 0, why: "Seeing the bar grow keeps you going." },
    ],
  },
  {
    id: "companies",
    icon: "rocket",
    title: "How companies grow",
    minutes: 5,
    summary: "From a small idea to a big business.",
    story: ["Many big companies started tiny: in a garage, a bedroom or a small shop.", "They made something people liked, sold it, and used the money to make more and make it better.", "When a company earns more than it spends, that extra is called profit."],
    fact: "One famous games company started out making playing cards.",
    tryThis: "Invent a company! What would you sell and who would buy it?",
    quiz: [
      { question: "What is profit?", options: ["Money left after costs", "All the money spent", "A type of share"], answer: 0, why: "Sales minus costs is profit." },
      { question: "How can a company grow?", options: ["By making things people want", "By doing nothing"], answer: 0, why: "Happy customers help a company grow." },
      { question: "If a company earns less than it spends for a long time…", options: ["It can get into trouble", "Nothing happens"], answer: 0, why: "Not every company succeeds, which is another reason to spread money out." },
    ],
  },
  {
    id: "ups-and-downs",
    icon: "chart",
    title: "Ups and downs",
    minutes: 4,
    summary: "Why prices wiggle, and staying calm.",
    story: ["Share prices move every day, like waves at the beach.", "News, new products and how people feel can all push a price up or down.", "When you invest for many years, one bumpy day matters much less. Talk to a grown-up if it worries you."],
    fact: "Even very big companies have days when their price drops.",
    tryThis: "Draw a wavy line that goes up and down. Can you find the overall direction?",
    quiz: [
      { question: "Do prices stay still?", options: ["Yes", "No, they move"], answer: 1, why: "Moving prices are normal." },
      { question: "What helps with bumpy days?", options: ["Thinking long term", "Panicking"], answer: 0, why: "Time smooths out many bumps." },
      { question: "Who can you talk to if you're worried?", options: ["A grown-up you trust", "No one"], answer: 0, why: "Money questions are good questions to ask." },
    ],
  },
  {
    id: "being-safe",
    icon: "key",
    title: "Keeping money safe",
    minutes: 4,
    summary: "Secrets, scams and smart choices.",
    story: ["Your PIN is a secret. Only share it with the grown-ups who look after you.", "If someone online promises free money or asks for your details, stop and tell a grown-up.", "If something sounds too good to be true, it usually is."],
    fact: "Banks and real companies don't ask you for your PIN in a message.",
    tryThis: "Practise saying: 'I need to ask a grown-up first.'",
    quiz: [
      { question: "Who should know your PIN?", options: ["Friends at school", "Only the grown-ups who look after you"], answer: 1, why: "A PIN works best when it stays secret." },
      { question: "A message says you won $1,000. What do you do?", options: ["Click it fast", "Tell a grown-up"], answer: 1, why: "Surprise prizes are a common trick." },
      { question: "'Double your money by tomorrow!' is probably…", options: ["A scam", "A great deal"], answer: 0, why: "Real investing is slow and never guaranteed." },
    ],
  },
  {
    id: "sharing",
    icon: "gift",
    title: "Giving and sharing",
    minutes: 3,
    summary: "Money can help others too.",
    story: ["Money can buy things for you, and it can also help other people.", "A gift can be a toy, a donation to an animal shelter, or even a share in a company.", "Being generous with time counts as well: helping a neighbour costs nothing."],
    fact: "Saying thank you is a gift that everyone can afford.",
    tryThis: "Write a thank-you note to someone who has given you something.",
    quiz: [
      { question: "Can money help other people?", options: ["Yes", "No"], answer: 0, why: "Giving is one of the things money can do." },
      { question: "Which gift costs no money?", options: ["Helping a neighbour", "A new phone"], answer: 0, why: "Your time and kindness matter." },
      { question: "What is nice to do after getting a gift?", options: ["Say thank you", "Nothing"], answer: 0, why: "Thanking someone makes them feel good too." },
    ],
  },
];

/** The first lesson not yet done is open; finished ones can be read again; the rest wait their turn. */
export function lessonState(index: number, done: readonly string[]): "done" | "open" | "locked" {
  if (done.includes(LESSONS[index].id)) return "done";
  return LESSONS.slice(0, index).every((l) => done.includes(l.id)) ? "open" : "locked";
}
