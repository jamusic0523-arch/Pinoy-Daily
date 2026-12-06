import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const presenceSchema = z.object({
  userIds: z.array(z.string().min(1).max(191)).max(100).optional(),
});

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const lastActiveAt = new Date();

    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt },
    });

    return NextResponse.json({ ok: true, lastActiveAt });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { searchParams } = new URL(request.url);
    const parsed = presenceSchema.safeParse({
      userIds: searchParams.getAll("userId"),
    });

    if (!parsed.success) {
      return jsonError("Invalid user IDs.", 400);
    }

    const memberships = await prisma.conversationMember.findMany({
      where: {
        userId: user.id,
        conversation: {
          is: {
            OR: [
              { request: { is: null } },
              { request: { is: { status: "accepted" } } },
            ],
          },
        },
      },
      select: {
        conversation: {
          select: {
            members: {
              where: { userId: { not: user.id } },
              select: { userId: true },
            },
          },
        },
      },
    });

    const allowedUserIds = [
      ...new Set(
        memberships.flatMap((membership) =>
          membership.conversation.members.map((member) => member.userId)
        )
      ),
    ];

    const requestedIds = parsed.data.userIds ?? [];
    const targetIds = requestedIds.length > 0
      ? allowedUserIds.filter((id) => requestedIds.includes(id))
      : allowedUserIds;

    if (targetIds.length === 0) {
      return NextResponse.json({ presence: [] });
    }

    const users = await prisma.user.findMany({
      where: { id: { in: targetIds } },
      select: {
        id: true,
        lastActiveAt: true,
      },
    });

    const now = Date.now();

    return NextResponse.json({
      presence: users.map((target) => ({
        userId: target.id,
        isOnline: target.lastActiveAt
          ? now - target.lastActiveAt.getTime() <= 5 * 60 * 1000
          : false,
        lastActiveAt: target.lastActiveAt,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}