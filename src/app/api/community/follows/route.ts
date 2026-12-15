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
};

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const blocks = await prisma.userBlock.findMany({
      where: {
        OR: [
          { blockerId: user.id },
          { blockedId: user.id },
        ],
      },
      select: {
        blockerId: true,
        blockedId: true,
      },
    });

    const blockedIds = [
      ...new Set(
        blocks.map((block) =>
          block.blockerId === user.id
            ? block.blockedId
            : block.blockerId,
        ),
      ),
    ];

    const follows = await prisma.communityFollow.findMany({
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
    });

    return NextResponse.json({
      follows: follows.map((follow) => ({
        id: follow.id,
        createdAt: follow.createdAt,
        user: follow.following,
      })),
      total: follows.length,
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

    return NextResponse.json({ follow }, { status: 201 });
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

    await prisma.communityFollow.deleteMany({
      where: {
        followerId: user.id,
        followingId: parsed.data.userId,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}