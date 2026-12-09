import { redirect } from "next/navigation";

// There is no cart any more: one gift, one checkout. Old links and bookmarks land on checkout.
export default function CartRedirect() {
  redirect("/checkout");
}
