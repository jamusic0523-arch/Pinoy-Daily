import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const searchSchema = z.string().trim().min(2).max(50);

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return jsonError("Unauthorized", 401);

    const rawQuery = new URL(request.url).searchParams.get("q") ?? "";
    const query = searchSchema.parse(rawQuery).replace(/^@/, "");

    if (query.length < 2) {
      return jsonError("Enter at least 2 characters to search.", 400);
    }

    const blocks = await prisma.userBlock.findMany({
      where: {
        OR: [
          { blockerId: currentUser.id },
          { blockedId: currentUser.id },
        ],
      },
      select: {
        blockerId: true,
        blockedId: true,
      },
    });

    const blockedIds = blocks.map((block) =>
      block.blockerId === currentUser.id
        ? block.blockedId
        : block.blockerId
    );

    const users = await prisma.user.findMany({
      where: {
        id: {
          not: currentUser.id,
          notIn: blockedIds,
        },
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { username: { contains: query, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        name: true,
        username: true,
        avatar: true,
        profilePhotoUrl: true,
        messagePrivacy: true,
      },
      orderBy: [
        { username: "asc" },
        { name: "asc" },
      ],
      take: 20,
    });

    return NextResponse.json({ users });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return jsonError("Enter 2–50 characters to search.", 400);
    }

    return handleApiError(error);
  }
}