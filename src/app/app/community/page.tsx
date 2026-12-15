import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { CommunityClient } from "./CommunityClient";

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return <CommunityClient currentUserId={user.id} />;
}