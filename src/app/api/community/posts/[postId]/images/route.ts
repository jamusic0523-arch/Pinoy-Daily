import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { del, put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const MAX_FILE_SIZE = 4 * 1024 * 1024;
const MAX_IMAGES = 8;

type RouteContext = {
  params: Promise<{ postId: string }>;
};

function validImageSignature(bytes: Uint8Array, type: string) {
  if (type === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (type === "image/png") {
    return bytes[0] === 0x89 && bytes[1] === 0x50 &&
      bytes[2] === 0x4e && bytes[3] === 0x47;
  }

  if (type === "image/webp") {
    return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  }

  return false;
}

export async function POST(request: Request, context: RouteContext) {
  let uploadedPath: string | null = null;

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
      },
    });

    if (!post || post.authorId !== user.id) {
      return jsonError("Post not found.", 404);
    }

    if (!["draft", "published"].includes(post.status)) {
      return jsonError("Photos cannot be added to this post.", 409);
    }

    const formData = await request.formData();
    const file = formData.get("photo");

    if (!(file instanceof File)) {
      return jsonError("Please choose a photo.", 400);
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return jsonError("Each photo must be smaller than 4 MB.", 400);
    }

    const allowedTypes: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };

    const extension = allowedTypes[file.type];

    if (!extension) {
      return jsonError("Only JPG, PNG, and WebP photos are supported.", 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());

    if (!validImageSignature(bytes, file.type)) {
      return jsonError("The selected file is not a valid image.", 400);
    }

    const imageCount = await prisma.communityPostImage.count({
      where: { postId: post.id },
    });

    if (imageCount >= MAX_IMAGES) {
      return jsonError(`A post can have up to ${MAX_IMAGES} photos.`, 400);
    }

    const pathname =
      `community-posts/${user.id}/${post.id}/${randomUUID()}.${extension}`;

    const uploaded = await put(pathname, file, {
      access: "private",
      addRandomSuffix: true,
      contentType: file.type,
      maximumSizeInBytes: MAX_FILE_SIZE,
    });

    uploadedPath = uploaded.pathname;

    const image = await prisma.communityPostImage.create({
      data: {
        postId: post.id,
        blobPath: uploaded.pathname,
        contentType: file.type,
        byteSize: file.size,
        sortOrder: imageCount,
      },
      select: {
        id: true,
        contentType: true,
        byteSize: true,
        sortOrder: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      ok: true,
      image: {
        ...image,
        url: `/api/community/images/${image.id}`,
      },
    }, { status: 201 });
  } catch (error) {
    if (uploadedPath) {
      try {
        await del(uploadedPath);
      } catch {
        // Best-effort cleanup if database saving fails.
      }
    }

    return handleApiError(error);
  }
}