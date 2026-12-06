import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const blockSchema = z.object({
  userId: z.string().trim().min(1).max(191),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const blocks = await prisma.userBlock.findMany({
      where: { blockerId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        blocked: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
            profilePhotoUrl: true,
          },
        },
      },
    });

    return NextResponse.json({ blocks });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const body = blockSchema.parse(await request.json());

    if (body.userId === user.id) {
      return jsonError("You cannot block yourself.", 400);
    }

    const target = await prisma.user.findUnique({
      where: { id: body.userId },
      select: { id: true },
    });

    if (!target) {
      return jsonError("User not found.", 404);
    }

    const block = await prisma.userBlock.upsert({
      where: {
        blockerId_blockedId: {
          blockerId: user.id,
          blockedId: target.id,
        },
      },
      update: {},
      create: {
        blockerId: user.id,
        blockedId: target.id,
      },
      select: {
        id: true,
        blockerId: true,
        blockedId: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ ok: true, block }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const body = blockSchema.parse(await request.json());

    const result = await prisma.userBlock.deleteMany({
      where: {
        blockerId: user.id,
        blockedId: body.userId,
      },
    });

    return NextResponse.json({
      ok: true,
      unblocked: result.count > 0,
    });
  } catch (error) {
    return handleApiError(error);
  }
}