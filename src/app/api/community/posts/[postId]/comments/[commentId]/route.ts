import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ postId: string; commentId: string }>;
};

const updateSchema = z.object({
  content: z.string().trim().min(1).max(2000),
});

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { postId, commentId } = await context.params;

    const comment = await prisma.communityComment.findUnique({
      where: { id: commentId },
      select: {
        id: true,
        postId: true,
        authorId: true,
        status: true,
      },
    });

    if (!comment || comment.postId !== postId || comment.authorId !== user.id) {
      return jsonError("Comment not found.", 404);
    }

    if (comment.status !== "active") {
      return jsonError("This comment cannot be edited.", 409);
    }

    const post = await prisma.communityPost.findUnique({
      where: { id: postId },
      select: {
        status: true,
        visibility: true,
        authorId: true,
        author: {
          select: { profileVisibility: true },
        },
      },
    });

    if (!post || post.status !== "published") {
      return jsonError("Post not found.", 404);
    }

    if (post.authorId !== user.id) {
      const [blocked, follow] = await Promise.all([
        prisma.userBlock.findFirst({
          where: {
            OR: [
              { blockerId: user.id, blockedId: post.authorId },
              { blockerId: post.authorId, blockedId: user.id },
            ],
          },
          select: { id: true },
        }),
        post.author.profileVisibility === "public"
          ? Promise.resolve(null)
          : prisma.communityFollow.findUnique({
              where: {
                followerId_followingId: {
                  followerId: user.id,
                  followingId: post.authorId,
                },
              },
              select: { id: true },
            }),
      ]);

      if (
        blocked ||
        (
          (post.author.profileVisibility === "public" && post.visibility !== "public") ||
          (post.author.profileVisibility !== "public" && !follow)
        )
      ) {
        return jsonError("Post not found.", 404);
      }
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const parsed = updateSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ?? "Invalid comment.",
        400,
      );
    }

    const updated = await prisma.communityComment.update({
      where: { id: commentId },
      data: { content: parsed.data.content },
      select: {
        id: true,
        content: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ comment: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { postId, commentId } = await context.params;

    const comment = await prisma.communityComment.findUnique({
      where: { id: commentId },
      select: {
        id: true,
        postId: true,
        authorId: true,
        status: true,
      },
    });

    if (!comment || comment.postId !== postId || comment.authorId !== user.id) {
      return jsonError("Comment not found.", 404);
    }

    if (comment.status !== "active") {
      return NextResponse.json({ ok: true });
    }

    await prisma.communityComment.update({
      where: { id: commentId },
      data: { status: "deleted" },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
