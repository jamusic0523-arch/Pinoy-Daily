import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { MessengerClient } from "@/components/messages/MessengerClient";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return <MessengerClient />;
}