import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { del } from "@vercel/blob";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const schema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(40),
  username: z.string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must not exceed 20 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores")
    .transform((value) => value.toLowerCase()),
  bio: z.string().trim().max(160, "Bio must not exceed 160 characters").nullable().optional(),
  avatar: z.string().max(50).nullable().optional(),
  removeProfilePhoto: z.boolean().optional(),
});

function isOwnedPhoto(path: string | null, userId: string) {
  return !!path && path.startsWith(`profile-photos/${userId}/`);
}

function getProfilePhotoUrl(userId: string, photoPath: string | null) {
  if (!photoPath) return null;
  const version = photoPath.split("/").pop() ?? photoPath;
  return `/api/profile/photo/${encodeURIComponent(userId)}?v=${encodeURIComponent(version)}`;
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    return NextResponse.json({
      profile: {
        name: user.name,
        username: user.username,
        bio: user.bio,
        avatar: user.avatar,
        profilePhotoUrl: getProfilePhotoUrl(user.id, user.profilePhotoUrl),
        profileVisibility: user.profileVisibility,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const body = schema.parse(await request.json());

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: body.name,
        username: body.username,
        ...(body.bio !== undefined && { bio: body.bio || null }),
        ...(body.avatar !== undefined && { avatar: body.avatar }),
        ...(body.removeProfilePhoto && { profilePhotoUrl: null }),
      },
      select: {
        name: true,
        username: true,
        bio: true,
        avatar: true,
        profilePhotoUrl: true,
        profileVisibility: true,
      },
    });

    if (
      body.removeProfilePhoto &&
      isOwnedPhoto(user.profilePhotoUrl, user.id)
    ) {
      try {
        await del(user.profilePhotoUrl!);
      } catch {
        // The database reference is already cleared.
      }
    }

    return NextResponse.json({
      ok: true,
      profile: {
        ...updated,
        profilePhotoUrl: getProfilePhotoUrl(user.id, updated.profilePhotoUrl),
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return jsonError("That username is already taken", 409);
    }

    return handleApiError(error);
  }
}
