import { NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ imageId: string }>;
};

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

export async function GET(_request: Request, context: RouteContext) {
  try {
    const viewer = await getCurrentUser();

    if (!viewer) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { imageId } = await context.params;

    const image = await prisma.communityPostImage.findUnique({
      where: { id: imageId },
      select: {
        blobPath: true,
        contentType: true,
        post: {
          select: {
            authorId: true,
            status: true,
            visibility: true,
            author: {
              select: {
                profileVisibility: true,
              },
            },
          },
        },
      },
    });

    if (!image || !allowedTypes.includes(image.contentType)) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    const isAuthor = image.post.authorId === viewer.id;

    if (!isAuthor) {
      if (image.post.status !== "published") {
        return NextResponse.json({ error: "Photo not found" }, { status: 404 });
      }

      const [blocked, follow] = await Promise.all([
        prisma.userBlock.findFirst({
          where: {
            OR: [
              { blockerId: viewer.id, blockedId: image.post.authorId },
              { blockerId: image.post.authorId, blockedId: viewer.id },
            ],
          },
          select: { id: true },
        }),
        image.post.author.profileVisibility === "public"
          ? Promise.resolve(null)
          : prisma.communityFollow.findUnique({
              where: {
                followerId_followingId: {
                  followerId: viewer.id,
                  followingId: image.post.authorId,
                },
              },
              select: { id: true },
            }),
      ]);

      if (
        blocked ||
        (
          (image.post.author.profileVisibility === "public" && image.post.visibility !== "public") ||
          (image.post.author.profileVisibility !== "public" && !follow)
        )
      ) {
        return NextResponse.json({ error: "Photo not found" }, { status: 404 });
      }
    }

    const result = await get(image.blobPath, {
      access: "private",
      useCache: false,
    });

    if (
      !result ||
      result.statusCode !== 200 ||
      !result.stream ||
      result.blob.contentType !== image.contentType
    ) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    return new Response(result.stream, {
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load community photo." },
      { status: 500 },
    );
  }
}
