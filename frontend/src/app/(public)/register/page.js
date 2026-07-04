// Authentication is passwordless (email OTP) and the user record is
// auto-created on first successful verification, so there is no separate
// registration step — send anyone hitting /register to the login screen.
import { redirect } from "next/navigation";

export default function Page() {
  redirect("/login");
}
