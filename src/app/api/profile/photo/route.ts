import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { del, put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const MAX_FILE_SIZE = 4 * 1024 * 1024;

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

function isOwnedPhoto(path: string | null, userId: string) {
  return !!path && path.startsWith(`profile-photos/${userId}/`);
}

export async function POST(request: Request) {
  let uploadedPath: string | null = null;

  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const formData = await request.formData();
    const file = formData.get("photo");

    if (!(file instanceof File)) {
      return jsonError("Please choose a photo to upload.", 400);
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return jsonError("Photo must be smaller than 4 MB.", 400);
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

    const pathname = `profile-photos/${user.id}/${randomUUID()}.${extension}`;
    const uploaded = await put(pathname, file, {
      access: "private",
      addRandomSuffix: true,
      contentType: file.type,
      maximumSizeInBytes: MAX_FILE_SIZE,
    });

    uploadedPath = uploaded.pathname;

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { profilePhotoUrl: uploaded.pathname },
      select: { id: true, profilePhotoUrl: true },
    });

    if (
      user.profilePhotoUrl &&
      user.profilePhotoUrl !== updated.profilePhotoUrl &&
      isOwnedPhoto(user.profilePhotoUrl, user.id)
    ) {
      try {
        await del(user.profilePhotoUrl);
      } catch {
        // Keep the new photo even if old-photo cleanup fails.
      }
    }

    return NextResponse.json({
      ok: true,
      profilePhotoUrl: `/api/profile/photo/${user.id}?v=${encodeURIComponent(uploaded.pathname.split("/").pop() ?? uploaded.pathname)}`,
    });
  } catch (error) {
    if (uploadedPath) {
      try {
        await del(uploadedPath);
      } catch {
        // Best-effort cleanup if the database update failed.
      }
    }
    return handleApiError(error);
  }
}
