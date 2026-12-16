import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ postId: string }>;
};

const reactionSchema = z.object({
  type: z.enum(["like", "love", "haha", "wow", "sad"]),
});

async function canInteract(postId: string, userId: string) {
  const post = await prisma.communityPost.findUnique({
    where: { id: postId },
    select: {
      id: true,
      authorId: true,
      status: true,
      visibility: true,
      author: {
        select: { profileVisibility: true },
      },
    },
  });

  if (!post || post.status !== "published") return false;
  if (post.authorId === userId) return true;

  const [blocked, follow] = await Promise.all([
    prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: userId, blockedId: post.authorId },
          { blockerId: post.authorId, blockedId: userId },
        ],
      },
      select: { id: true },
    }),
    post.author.profileVisibility === "public"
      ? Promise.resolve(null)
      : prisma.communityFollow.findUnique({
          where: {
            followerId_followingId: {
              followerId: userId,
              followingId: post.authorId,
            },
          },
          select: { id: true },
        }),
  ]);

  return !blocked && (
    post.author.profileVisibility === "public"
      ? post.visibility === "public"
      : Boolean(follow)
  );
}
export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { postId } = await context.params;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const parsed = reactionSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid reaction type.", 400);
    }

    if (!(await canInteract(postId, user.id))) {
      return jsonError("Post not found.", 404);
    }

    const reaction = await prisma.communityPostReaction.upsert({
      where: {
        postId_userId: {
          postId,
          userId: user.id,
        },
      },
      create: {
        postId,
        userId: user.id,
        type: parsed.data.type,
      },
      update: {
        type: parsed.data.type,
      },
      select: {
        id: true,
        postId: true,
        type: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ reaction });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { postId } = await context.params;

    if (!(await canInteract(postId, user.id))) {
      return jsonError("Post not found.", 404);
    }

    await prisma.communityPostReaction.deleteMany({
      where: {
        postId,
        userId: user.id,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}