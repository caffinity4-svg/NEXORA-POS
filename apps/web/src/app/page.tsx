import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export default async function RootPage() {
  // Server-side: check if user is logged in
  const cookieStore = await cookies();
  const hasRefreshToken = cookieStore.has("nexora_refresh");

  if (hasRefreshToken) {
    redirect("/dashboard");
  } else {
    redirect("/login");
  }
}
