import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ postId: string }>;
};

const commentSchema = z.object({
  content: z.string().trim().min(1).max(2000),
  parentId: z.string().trim().min(1).max(191).nullable().optional(),
});

const authorSelect = {
  id: true,
  name: true,
  username: true,
  avatar: true,
};

async function getBlockedIds(userId: string) {
  const blocks = await prisma.userBlock.findMany({
    where: {
      OR: [
        { blockerId: userId },
        { blockedId: userId },
      ],
    },
    select: {
      blockerId: true,
      blockedId: true,
    },
  });

  return [
    ...new Set(
      blocks.map((block) =>
        block.blockerId === userId
          ? block.blockedId
          : block.blockerId,
      ),
    ),
  ];
}

async function canAccessPost(postId: string, userId: string) {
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
export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { postId } = await context.params;

    if (!(await canAccessPost(postId, user.id))) {
      return jsonError("Post not found.", 404);
    }

    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") ?? "1");
    const limit = Number(params.get("limit") ?? "30");

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 50
    ) {
      return jsonError("Invalid pagination parameters.", 400);
    }

    const blockedIds = await getBlockedIds(user.id);

    const where = {
      postId,
      parentId: null,
      status: "active",
      authorId: { notIn: blockedIds },
    };

    const [comments, total] = await Promise.all([
      prisma.communityComment.findMany({
        where,
        orderBy: { createdAt: "asc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          author: {
            select: authorSelect,
          },
          replies: {
            where: {
              status: "active",
              authorId: { notIn: blockedIds },
            },
            orderBy: { createdAt: "asc" },
            take: 50,
            include: {
              author: {
                select: authorSelect,
              },
            },
          },
        },
      }),
      prisma.communityComment.count({ where }),
    ]);

    return NextResponse.json({
      comments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { postId } = await context.params;

    if (!(await canAccessPost(postId, user.id))) {
      return jsonError("Post not found.", 404);
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const parsed = commentSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ?? "Invalid comment.",
        400,
      );
    }

    if (parsed.data.parentId) {
      const parent = await prisma.communityComment.findUnique({
        where: { id: parsed.data.parentId },
        select: {
          id: true,
          postId: true,
          parentId: true,
          status: true,
          authorId: true,
        },
      });

      if (
        !parent ||
        parent.postId !== postId ||
        parent.status !== "active" ||
        parent.parentId !== null
      ) {
        return jsonError("This comment cannot receive a reply.", 404);
      }

      const blocked = await prisma.userBlock.findFirst({
        where: {
          OR: [
            { blockerId: user.id, blockedId: parent.authorId },
            { blockerId: parent.authorId, blockedId: user.id },
          ],
        },
        select: { id: true },
      });

      if (blocked) {
        return jsonError("You cannot reply to this comment.", 403);
      }
    }

    const comment = await prisma.communityComment.create({
      data: {
        postId,
        authorId: user.id,
        parentId: parsed.data.parentId ?? null,
        content: parsed.data.content,
      },
      include: {
        author: {
          select: authorSelect,
        },
      },
    });

    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}