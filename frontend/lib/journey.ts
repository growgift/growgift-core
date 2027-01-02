// The website tour: what each step says, and where it may open by itself. Dependency-free so it is unit-tested.
import type { GGIconName } from "@/components/GGIcon";

export type JourneyStep = { icon: GGIconName; title: string; text: string; link?: { href: string; label: string } };

const ADULT: JourneyStep[] = [
  { icon: "sprout", title: "Welcome to GrowGift", text: "Give someone a piece of a company they love, and help your family grow up as owners. Here is how the site works." },
  { icon: "gift", title: "Gift a share", text: "Pick a company by interests and hobbies or with the stock screener, choose an amount, add a message and pay. They receive a gift code.", link: { href: "/gift/new", label: "Gift a share" } },
  { icon: "box", title: "Redeem a gift", text: "Received a code? Enter it, register with our brokerage partner, and the shares become yours.", link: { href: "/redeem", label: "Redeem a gift" } },
  { icon: "family", title: "Set up your family", text: "Once your own registration is approved, add your children and partner. Each child gets a login code and PIN.", link: { href: "/family", label: "My Family" } },
  { icon: "jar", title: "Chores, jars and goals", text: "Chore rewards are shared across the Shares, Indices and ETFs jars. Add goals with their own jars, and invest once there is A$50.", link: { href: "/family", label: "Open My Family" } },
  { icon: "chart", title: "Invest and track", text: "Invest or sell from your account, and follow what you own in your portfolio.", link: { href: "/profile?tab=portfolio", label: "My portfolio" } },
  { icon: "person", title: "Your account", text: "Your details, documents and subscription are in My profile. You can open this tour again from the About menu.", link: { href: "/profile", label: "My profile" } },
];

const CHILD: JourneyStep[] = [
  { icon: "piggy", title: "Welcome!", text: "This is your own money garden. Have a quick look around." },
  { icon: "building", title: "My shares and gifts", text: "See the little pieces of companies that are yours, and who gave you gifts.", link: { href: "/kid?tab=shares", label: "My shares" } },
  { icon: "jar", title: "My jars and goals", text: "Watch your jars fill up, and see how close you are to your goals.", link: { href: "/kid?tab=jars", label: "My jars" } },
  { icon: "chores", title: "My chores", text: "Tick off a chore when you've done it and add a photo. A grown-up approves it.", link: { href: "/kid?tab=chores", label: "My chores" } },
  { icon: "cap", title: "Learn", text: "Short stories and quizzes about money and owning shares.", link: { href: "/kid?tab=learn", label: "Start learning" } },
];

export const journeyFor = (role: string | null | undefined): JourneyStep[] => (role === "child" ? CHILD : ADULT);

// Pages where someone is in the middle of something: the tour waits until they are elsewhere.
const BUSY = ["/login", "/signup", "/kid-login", "/forgot-password", "/reset-password", "/verify-email", "/onboarding", "/kyc", "/subscribe", "/redeem", "/gift", "/checkout", "/tour"];

export const mayOpenTour = (pathname: string) => !BUSY.some((p) => pathname === p || pathname.startsWith(p + "/"));
