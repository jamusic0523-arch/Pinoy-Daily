import { NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ userId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { userId } = await context.params;

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        profileVisibility: true,
        profilePhotoUrl: true,
      },
    });

    if (
      !target ||
      !target.profilePhotoUrl ||
      !target.profilePhotoUrl.startsWith(`profile-photos/${target.id}/`)
    ) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    if (target.profileVisibility !== "public") {
      const viewer = await getCurrentUser();

      if (!viewer) {
        return NextResponse.json({ error: "Photo not found" }, { status: 404 });
      }

      if (viewer.id !== target.id) {
        const blocked = await prisma.userBlock.findFirst({
          where: {
            OR: [
              { blockerId: viewer.id, blockedId: target.id },
              { blockerId: target.id, blockedId: viewer.id },
            ],
          },
          select: { id: true },
        });

        if (blocked) {
          return NextResponse.json({ error: "Photo not found" }, { status: 404 });
        }

        const sharedConversation = await prisma.conversation.findFirst({
          where: {
            AND: [
              { members: { some: { userId: viewer.id } } },
              { members: { some: { userId: target.id } } },
              {
                OR: [
                  { request: { is: null } },
                  { request: { is: { status: "accepted" } } },
                ],
              },
            ],
          },
          select: { id: true },
        });

        if (!sharedConversation) {
          return NextResponse.json({ error: "Photo not found" }, { status: 404 });
        }
      }
    }

    const result = await get(target.profilePhotoUrl, {
      access: "private",
      useCache: false,
    });

    if (!result || result.statusCode !== 200 || !result.stream || !result.blob.contentType) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    return new Response(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to load photo" }, { status: 500 });
  }
}