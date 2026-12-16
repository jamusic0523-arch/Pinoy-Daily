import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ userId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) return jsonError("Unauthorized", 401);

    const { userId } = await context.params;
    const lookup = decodeURIComponent(userId).trim();

    if (!lookup) {
      return jsonError("User not found.", 404);
    }

    const profile = await prisma.user.findFirst({
      where: {
        OR: [{ id: lookup }, { username: lookup }],
      },
      select: {
        id: true,
        name: true,
        username: true,
        avatar: true,
        profilePhotoUrl: true,
        bio: true,
        profileVisibility: true,
        createdAt: true,
        _count: {
          select: {
            communityFollowsReceived: true,
            communityFollowsSent: true,
            communityPosts: {
              where: { status: "published" },
            },
          },
        },
      },
    });

    if (!profile) {
      return jsonError("User not found.", 404);
    }

    const isSelf = profile.id === viewer.id;

    if (!isSelf) {
      const blocked = await prisma.userBlock.findFirst({
        where: {
          OR: [
            { blockerId: viewer.id, blockedId: profile.id },
            { blockerId: profile.id, blockedId: viewer.id },
          ],
        },
        select: { id: true },
      });

      if (blocked) {
        return jsonError("User not found.", 404);
      }
    }

    const [followRecord, pendingRequest] = isSelf
      ? [null, null]
      : await Promise.all([
          prisma.communityFollow.findUnique({
            where: {
              followerId_followingId: {
                followerId: viewer.id,
                followingId: profile.id,
              },
            },
            select: { id: true },
          }),
          prisma.communityFollowRequest.findUnique({
            where: {
              senderId_recipientId: {
                senderId: viewer.id,
                recipientId: profile.id,
              },
            },
            select: { id: true, status: true },
          }),
        ]);

    const isFollowing = Boolean(followRecord);
    const hasPendingRequest =
      !isFollowing && pendingRequest?.status === "pending";
    const isPublic = profile.profileVisibility === "public";
    const canViewContent = isSelf || isPublic || isFollowing;

    const rawPosts = canViewContent
      ? await prisma.communityPost.findMany({
          where: {
            authorId: profile.id,
            status: "published",
            ...(isSelf || isFollowing ? {} : { visibility: "public" }),
          },
          orderBy: { createdAt: "desc" },
          take: 30,
          select: {
            id: true,
            content: true,
            topic: true,
            visibility: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            images: {
              orderBy: { sortOrder: "asc" },
              select: {
                id: true,
                contentType: true,
                sortOrder: true,
              },
            },
            reactions: {
              where: { userId: viewer.id },
              select: { type: true },
            },
            _count: {
              select: {
                reactions: true,
                comments: {
                  where: { status: "active" },
                },
              },
            },
          },
        })
      : [];

    const posts = rawPosts.map((post) => ({
      id: post.id,
      content: post.content,
      topic: post.topic,
      visibility: post.visibility,
      status: post.status,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      images: post.images,
      myReaction: post.reactions[0]?.type ?? null,
      reactionCount: post._count.reactions,
      commentCount: post._count.comments,
    }));

    return NextResponse.json({
      user: {
        id: profile.id,
        name: profile.name,
        username: profile.username,
        avatar: profile.avatar,
        profilePhotoUrl: profile.profilePhotoUrl,
        bio: profile.bio,
        profileVisibility: profile.profileVisibility,
        createdAt: profile.createdAt,
      },
      counts: {
        followers: profile._count.communityFollowsReceived,
        following: profile._count.communityFollowsSent,
        posts: profile._count.communityPosts,
      },
      relationship: {
        isSelf,
        isFollowing,
        hasPendingRequest,
        canViewContent,
      },
      posts,
    });
  } catch (error) {
    return handleApiError(error);
  }
}