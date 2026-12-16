import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const markReadSchema = z.object({
  notificationId: z.string().trim().min(1).max(191).optional(),
  markAll: z.boolean().optional(),
});

const actorSelect = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  profilePhotoUrl: true,
};

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const blocks = await prisma.userBlock.findMany({
      where: {
        OR: [{ blockerId: user.id }, { blockedId: user.id }],
      },
      select: { blockerId: true, blockedId: true },
    });

    const blockedIds = [
      ...new Set(
        blocks.map((b) => (b.blockerId === user.id ? b.blockedId : b.blockerId)),
      ),
    ];

    const [notifications, unreadCount] = await Promise.all([
      prisma.communityNotification.findMany({
        where: {
          recipientId: user.id,
          actorId: { notIn: blockedIds },
        },
        orderBy: { createdAt: "desc" },
        take: 40,
        select: {
          id: true,
          type: true,
          readAt: true,
          createdAt: true,
          actor: {
            select: actorSelect,
          },
        },
      }),
      prisma.communityNotification.count({
        where: {
          recipientId: user.id,
          readAt: null,
          actorId: { notIn: blockedIds },
        },
      }),
    ]);

    return NextResponse.json({
      notifications,
      unreadCount,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const parsed = markReadSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid payload.", 400);
    }

    const { notificationId, markAll } = parsed.data;
    const now = new Date();

    if (markAll) {
      await prisma.communityNotification.updateMany({
        where: {
          recipientId: user.id,
          readAt: null,
        },
        data: { readAt: now },
      });

      return NextResponse.json({ ok: true });
    }

    if (!notificationId) {
      return jsonError("notificationId or markAll is required.", 400);
    }

    await prisma.communityNotification.updateMany({
      where: {
        id: notificationId,
        recipientId: user.id,
        readAt: null,
      },
      data: { readAt: now },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}