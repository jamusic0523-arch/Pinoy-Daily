import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ postId: string }>;
};

const updateSchema = z.object({
  content: z.string().trim().max(5000).optional(),
  topic: z.string().trim().max(40).nullable().optional(),
  status: z.literal("published").optional(),
}).strict();

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { postId } = await context.params;

    const post = await prisma.communityPost.findUnique({
      where: { id: postId },
      select: { id: true, authorId: true, status: true, content: true },
    });

    if (!post || post.authorId !== user.id) {
      return jsonError("Post not found.", 404);
    }

    if (!["draft", "published"].includes(post.status)) {
      return jsonError("This post cannot be edited.", 409);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const parsed = updateSchema.safeParse(body);

    if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) {
      return jsonError("Please provide valid post content, topic, or publishing status.", 400);
    }

    const nextContent = parsed.data.content ?? post.content;
    const imageCount = await prisma.communityPostImage.count({
      where: { postId },
    });

    if (parsed.data.status === "published" && !nextContent.trim() && imageCount === 0) {
      return jsonError("Add text or at least one photo before publishing.", 400);
    }

    const updated = await prisma.communityPost.update({
      where: { id: postId },
      data: {
        ...parsed.data,
        status: parsed.data.status ?? post.status,
      },
      select: {
        id: true,
        content: true,
        topic: true,
        status: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ post: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { postId } = await context.params;

    const post = await prisma.communityPost.findUnique({
      where: { id: postId },
      select: { id: true, authorId: true, status: true },
    });

    if (!post || post.authorId !== user.id) {
      return jsonError("Post not found.", 404);
    }

    if (post.status === "removed") {
      return NextResponse.json({ ok: true });
    }

    await prisma.communityPost.update({
      where: { id: postId },
      data: { status: "removed" },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}