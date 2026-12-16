import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const followSchema = z.object({
  userId: z.string().trim().min(1).max(191),
});

const userSelect = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  profileVisibility: true,
};

async function getBlockedIds(userId: string): Promise<string[]> {
  const blocks = await prisma.userBlock.findMany({
    where: {
      OR: [{ blockerId: userId }, { blockedId: userId }],
    },
    select: {
      blockerId: true,
      blockedId: true,
    },
  });

  return [
    ...new Set(
      blocks.map((block) =>
        block.blockerId === userId ? block.blockedId : block.blockerId,
      ),
    ),
  ];
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const blockedIds = await getBlockedIds(user.id);

    const [follows, outgoingRequests] = await Promise.all([
      prisma.communityFollow.findMany({
        where: {
          followerId: user.id,
          followingId: { notIn: blockedIds },
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          createdAt: true,
          following: {
            select: userSelect,
          },
        },
      }),
      prisma.communityFollowRequest.findMany({
        where: {
          senderId: user.id,
          status: "pending",
          recipientId: { notIn: blockedIds },
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          createdAt: true,
          recipient: {
            select: userSelect,
          },
        },
      }),
    ]);

    return NextResponse.json({
      follows: follows.map((follow) => ({
        id: follow.id,
        createdAt: follow.createdAt,
        user: follow.following,
      })),
      total: follows.length,
      outgoingRequests: outgoingRequests.map((req) => ({
        id: req.id,
        status: req.status,
        createdAt: req.createdAt,
        user: req.recipient,
      })),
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

    const parsed = followSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("A valid user ID is required.", 400);
    }

    const targetId = parsed.data.userId;
    if (targetId === user.id) {
      return jsonError("You cannot follow yourself.", 400);
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: userSelect,
    });

    if (!target) {
      return jsonError("User not found.", 404);
    }

    const blocked = await prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: user.id, blockedId: targetId },
          { blockerId: targetId, blockedId: user.id },
        ],
      },
      select: { id: true },
    });

    if (blocked) {
      return jsonError("You cannot follow this user.", 403);
    }

    if (target.profileVisibility === "public") {
      const existingFollow = await prisma.communityFollow.findUnique({
        where: {
          followerId_followingId: {
            followerId: user.id,
            followingId: targetId,
          },
        },
        select: { id: true },
      });

      const follow = await prisma.communityFollow.upsert({
        where: {
          followerId_followingId: {
            followerId: user.id,
            followingId: targetId,
          },
        },
        create: {
          followerId: user.id,
          followingId: targetId,
        },
        update: {},
        select: {
          id: true,
          followerId: true,
          followingId: true,
          createdAt: true,
        },
      });

      await prisma.communityFollowRequest.deleteMany({
        where: {
          senderId: user.id,
          recipientId: targetId,
        },
      });

      if (!existingFollow) {
        await prisma.communityNotification.create({
          data: {
            recipientId: targetId,
            actorId: user.id,
            type: "new_follower",
          },
        });
      }

      return NextResponse.json(
        { status: "following", follow },
        { status: 201 },
      );
    }

    const existingRequest = await prisma.communityFollowRequest.findUnique({
      where: {
        senderId_recipientId: {
          senderId: user.id,
          recipientId: targetId,
        },
      },
      select: { id: true, status: true },
    });

    const followRequest = await prisma.communityFollowRequest.upsert({
      where: {
        senderId_recipientId: {
          senderId: user.id,
          recipientId: targetId,
        },
      },
      create: {
        senderId: user.id,
        recipientId: targetId,
        status: "pending",
      },
      update: {
        status: "pending",
      },
      select: {
        id: true,
        senderId: true,
        recipientId: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!existingRequest || existingRequest.status !== "pending") {
      await prisma.communityNotification.create({
        data: {
          recipientId: targetId,
          actorId: user.id,
          type: "follow_request",
        },
      });
    }

    return NextResponse.json(
      { status: "requested", followRequest },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const parsed = followSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("A valid user ID is required.", 400);
    }

    if (parsed.data.userId === user.id) {
      return jsonError("Invalid follow target.", 400);
    }

    await Promise.all([
      prisma.communityFollow.deleteMany({
        where: {
          followerId: user.id,
          followingId: parsed.data.userId,
        },
      }),
      prisma.communityFollowRequest.deleteMany({
        where: {
          senderId: user.id,
          recipientId: parsed.data.userId,
        },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}