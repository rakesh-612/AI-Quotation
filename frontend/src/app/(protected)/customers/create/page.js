// This route exists only as scaffolding. The real flow lives on /customers
// (create/edit is handled there via an in-page modal), so we send the
// user straight there instead of showing an empty placeholder.
import { redirect } from "next/navigation";

export default function Page() {
  redirect("/customers");
}
