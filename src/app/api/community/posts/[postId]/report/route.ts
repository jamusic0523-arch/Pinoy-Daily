import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ postId: string }>;
};

const reportSchema = z.object({
  reason: z.enum([
    "spam",
    "scam_or_fraud",
    "harassment",
    "hate_or_abuse",
    "inappropriate_content",
    "other",
  ]),
  details: z.string().trim().max(1000).optional().nullable(),
});

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { postId } = await context.params;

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

    if (
      !post ||
      post.status !== "published"
    ) {
      return jsonError("Post not found.", 404);
    }

    if (post.authorId === user.id) {
      return jsonError("You cannot report your own post.", 400);
    }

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
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const parsed = reportSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ?? "Invalid report information.",
        400,
      );
    }

    const existing = await prisma.communityPostReport.findUnique({
      where: {
        postId_reporterId: {
          postId,
          reporterId: user.id,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return jsonError("You have already reported this post.", 409);
    }

    const report = await prisma.communityPostReport.create({
      data: {
        postId,
        reporterId: user.id,
        reason: parsed.data.reason,
        details: parsed.data.details || null,
        status: "pending",
      },
      select: {
        id: true,
        reason: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message: "Your report has been submitted for review.",
        report,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}