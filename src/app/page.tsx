import { redirect } from "next/navigation";

/** The home page just sends people to their dashboard (sign-in is enforced there). */
export default function Home() {
  redirect("/dashboard");
}
