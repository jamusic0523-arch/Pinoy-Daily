import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const createPostSchema = z.object({
  content: z.string().trim().max(5000).default(""),
  topic: z.string().trim().max(40).nullable().optional(),
});

const postAuthorSelect = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  profileVisibility: true,
};

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const params = new URL(request.url).searchParams;
    const feed = params.get("feed") ?? "for-you";
    const topic = params.get("topic")?.trim() ?? "";
    const page = Number(params.get("page") ?? "1");
    const limit = Number(params.get("limit") ?? "15");

    if (!["for-you", "following", "trending"].includes(feed)) {
      return jsonError("Invalid community feed.", 400);
    }

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 30
    ) {
      return jsonError("Invalid pagination parameters.", 400);
    }

    if (topic.length > 40) {
      return jsonError("Topic is too long.", 400);
    }

    const [blocks, follows] = await Promise.all([
      prisma.userBlock.findMany({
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
      }),
      prisma.communityFollow.findMany({
        where: { followerId: user.id },
        select: { followingId: true },
      }),
    ]);

    const blockedUserIds = [
      ...new Set(
        blocks.map((block) =>
          block.blockerId === user.id
            ? block.blockedId
            : block.blockerId,
        ),
      ),
    ];

    const approvedFollowingIds = follows
      .map((follow) => follow.followingId)
      .filter((id) => !blockedUserIds.includes(id));

    const allowedAuthorIds = [...new Set([...approvedFollowingIds, user.id])];

    const visibilityOrFilter: Prisma.CommunityPostWhereInput[] =
      feed === "following"
        ? [{ authorId: { in: allowedAuthorIds } }]
        : [
            { authorId: { in: allowedAuthorIds } },
            {
              visibility: "public",
              author: {
                profileVisibility: "public",
              },
            },
          ];

    const where: Prisma.CommunityPostWhereInput = {
      status: "published",
      AND: [
        { authorId: { notIn: blockedUserIds } },
        { OR: visibilityOrFilter },
        ...(topic ? [{ topic }] : []),
      ],
    };

    const orderBy: Prisma.CommunityPostOrderByWithRelationInput[] =
      feed === "trending"
        ? [
            { reactions: { _count: "desc" } },
            { comments: { _count: "desc" } },
            { createdAt: "desc" },
          ]
        : [{ createdAt: "desc" }];

    const [posts, total] = await Promise.all([
      prisma.communityPost.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          author: {
            select: postAuthorSelect,
          },
          images: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              sortOrder: true,
              contentType: true,
            },
          },
          reactions: {
            where: { userId: user.id },
            select: { type: true },
          },
          _count: {
            select: {
              reactions: true,
              comments: true,
            },
          },
        },
      }),
      prisma.communityPost.count({ where }),
    ]);

    const formattedPosts = posts.map((post) => {
      const { reactions, ...rest } = post;

      return {
        ...rest,
        viewerReaction: reactions[0]?.type ?? null,
        images: post.images.map((image) => ({
          ...image,
          url: `/api/community/images/${image.id}`,
        })),
      };
    });

    return NextResponse.json({
      posts: formattedPosts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      feed,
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

    const parsed = createPostSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError("Invalid post data.", 400);
    }

    const post = await prisma.communityPost.create({
      data: {
        authorId: user.id,
        content: parsed.data.content,
        topic: parsed.data.topic || null,
        status: "draft",
        visibility: "public",
      },
      include: {
        author: {
          select: postAuthorSelect,
        },
        images: true,
        _count: {
          select: {
            reactions: true,
            comments: true,
          },
        },
      },
    });

    return NextResponse.json({ post }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}