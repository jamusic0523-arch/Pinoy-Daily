import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const actionSchema = z.object({
  requestId: z.string().trim().min(1).max(191),
  action: z.enum(["accept", "decline"]),
});

const senderSelect = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  profilePhotoUrl: true,
  profileVisibility: true,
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

    const requests = await prisma.communityFollowRequest.findMany({
      where: {
        recipientId: user.id,
        status: "pending",
        senderId: { notIn: blockedIds },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        createdAt: true,
        sender: {
          select: senderSelect,
        },
      },
    });

    return NextResponse.json({
      requests,
      total: requests.length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid requestId or action.", 400);
    }

    const { requestId, action } = parsed.data;

    const followRequest = await prisma.communityFollowRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        senderId: true,
        recipientId: true,
        status: true,
      },
    });

    if (!followRequest || followRequest.recipientId !== user.id) {
      return jsonError("Follow request not found.", 404);
    }

    const blocked = await prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: user.id, blockedId: followRequest.senderId },
          { blockerId: followRequest.senderId, blockedId: user.id },
        ],
      },
      select: { id: true },
    });

    if (blocked) {
      return jsonError("Cannot process request for a blocked user.", 403);
    }

    if (action === "accept") {
      await prisma.$transaction([
        prisma.communityFollowRequest.update({
          where: { id: followRequest.id },
          data: { status: "accepted" },
        }),
        prisma.communityFollow.upsert({
          where: {
            followerId_followingId: {
              followerId: followRequest.senderId,
              followingId: user.id,
            },
          },
          create: {
            followerId: followRequest.senderId,
            followingId: user.id,
          },
          update: {},
        }),
        prisma.communityNotification.create({
          data: {
            recipientId: followRequest.senderId,
            actorId: user.id,
            type: "accepted_request",
          },
        }),
      ]);

      return NextResponse.json({ ok: true, status: "accepted" });
    }

    await prisma.$transaction([
      prisma.communityFollowRequest.update({
        where: { id: followRequest.id },
        data: { status: "declined" },
      }),
      prisma.communityFollow.deleteMany({
        where: {
          followerId: followRequest.senderId,
          followingId: user.id,
        },
      }),
    ]);

    return NextResponse.json({ ok: true, status: "declined" });
  } catch (error) {
    return handleApiError(error);
  }
}