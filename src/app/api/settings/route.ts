import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const settings = await prisma.user.findUnique({
      where: { id: user.id },
      select: { profileVisibility: true },
    });

    return NextResponse.json({
      profileVisibility: settings?.profileVisibility ?? "private",
    });
  } catch (error) {
    return handleApiError(error);
  }
}

const schema = z.object({
  profileVisibility: z.enum(["public", "private"]),
});

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const body = schema.parse(await request.json());

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { profileVisibility: body.profileVisibility },
      select: { profileVisibility: true },
    });

    return NextResponse.json({
      ok: true,
      profileVisibility: updated.profileVisibility,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
